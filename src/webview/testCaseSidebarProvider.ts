import * as vscode from 'vscode';
import { CppRunner } from '../utils/cppRunner';
import { parseOJUrl, TestCase } from '../api';

/**
 * 比对结果接口
 */
interface CompareResult {
    success: boolean;
    message: string;
    details?: {
        expected: string;
        actual: string;
        diff?: string;
        matchType: 'exact' | 'whitespace-normalized' | 'none';
    };
}

/**
 * 测试用例侧边栏视图提供器
 */
export class TestCaseSidebarProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'autotestcase.testCaseView';

    private _view?: vscode.WebviewView;
    private _testInput: string = '';
    private _testResult: string = '';
    private _cppRunner: CppRunner;
    private _testCases: TestCase[] = []; // 存储多个测试用例
    private _currentTestCaseIndex: number = 0; // 当前测试用例索引

    constructor(private readonly _extensionUri: vscode.Uri) {
        this._cppRunner = new CppRunner();
    }

    public async resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(this._extensionUri, 'out'),
                vscode.Uri.joinPath(this._extensionUri, 'src')
            ]
        };

        webviewView.webview.html = await this._getHtmlForWebview(webviewView.webview);

        // 处理来自webview的消息
        webviewView.webview.onDidReceiveMessage(async (message) => {
            switch (message.type) {
                case 'updateInput':
                    this._testInput = message.value;
                    break;
                case 'runTest':
                    await this._runCppWithInput(message.value);
                    break;
                case 'clearInput':
                    this._testInput = '';
                    webviewView.webview.postMessage({ type: 'clearInput' });
                    break;
                case 'clearResult':
                    this._testResult = '';
                    webviewView.webview.postMessage({ type: 'clearResult' });
                    break;
                case 'fetchSample':
                    await this._fetchSampleFromUrl(message.url);
                    break;
                case 'selectTestCase':
                    this._selectTestCase(message.index);
                    break;
                case 'compareOutput':
                    await this._compareWithExpectedOutput(message.actualOutput, message.testCaseIndex);
                    break;
                case 'runAllTestCases':
                    await this._runAllTestCases();
                    break;
            }
        });
    }

    /**
     * 从 URL 获取样例数据
     */
    private async _fetchSampleFromUrl(url: string) {
        if (!url.trim()) {
            this._updateResult('错误: 请输入有效的链接');
            return;
        }

        // 显示获取状态
        this._view?.webview.postMessage({
            type: 'updateFetchStatus',
            status: 'fetching',
            message: '正在获取样例数据...'
        });

        try {
            const result = await parseOJUrl(url);

            if (result.success && result.data) {
                const { testCases, title } = result.data;

                if (testCases.length > 0) {
                    // 存储所有测试用例
                    this._testCases = testCases;

                    // 发送测试用例数据到前端
                    this._view?.webview.postMessage({
                        type: 'setTestCases',
                        testCases: testCases
                    });

                    // 默认选择第一个测试用例
                    if (testCases.length > 0) {
                        this._selectTestCase(0);
                    }

                    this._view?.webview.postMessage({
                        type: 'updateFetchStatus',
                        status: 'success',
                        message: `成功获取 ${testCases.length} 个样例！题目: ${title}`
                    });
                } else {
                    this._view?.webview.postMessage({
                        type: 'updateFetchStatus',
                        status: 'error',
                        message: '未找到样例数据'
                    });
                }
            } else {
                this._view?.webview.postMessage({
                    type: 'updateFetchStatus',
                    status: 'error',
                    message: result.error || '解析失败'
                });
            }
        } catch (error) {
            this._view?.webview.postMessage({
                type: 'updateFetchStatus',
                status: 'error',
                message: `获取失败: ${error}`
            });
        }
    }

    /**
     * 选择指定的测试用例
     */
    private _selectTestCase(index: number) {
        if (index >= 0 && index < this._testCases.length) {
            const testCase = this._testCases[index];
            this._testInput = testCase.input;
            this._currentTestCaseIndex = index;

            this._view?.webview.postMessage({
                type: 'setSampleData',
                value: testCase.input
            });

            this._view?.webview.postMessage({
                type: 'setActiveTab',
                index: index
            });
        }
    }

    /**
     * 比对输出结果
     */
    private async _compareWithExpectedOutput(actualOutput: string, testCaseIndex?: number) {
        const currentIndex = testCaseIndex ?? this._currentTestCaseIndex;

        if (currentIndex < 0 || currentIndex >= this._testCases.length) {
            this._view?.webview.postMessage({
                type: 'updateCompareResult',
                result: {
                    success: false,
                    message: '没有可用的测试用例进行比对'
                }
            });
            return;
        }

        const testCase = this._testCases[currentIndex];
        const expectedOutput = testCase.output;

        const compareResult = this._compareOutputs(actualOutput, expectedOutput);

        this._view?.webview.postMessage({
            type: 'updateCompareResult',
            result: compareResult
        });
    }

    /**
     * 比较两个输出字符串
     */
    private _compareOutputs(actual: string, expected: string): CompareResult {
        // 清理输出（移除首尾空白和统一换行符）
        const cleanActual = this._cleanOutput(actual);
        const cleanExpected = this._cleanOutput(expected);

        // 严格匹配
        const strictMatch = cleanActual === cleanExpected;

        if (strictMatch) {
            return {
                success: true,
                message: '✅ 输出完全匹配！',
                details: {
                    expected: cleanExpected,
                    actual: cleanActual,
                    matchType: 'exact'
                }
            };
        }

        // 忽略空白字符的匹配
        const normalizedActual = this._normalizeWhitespace(cleanActual);
        const normalizedExpected = this._normalizeWhitespace(cleanExpected);

        if (normalizedActual === normalizedExpected) {
            return {
                success: true,
                message: '✅ 输出匹配（忽略空白字符）！',
                details: {
                    expected: cleanExpected,
                    actual: cleanActual,
                    matchType: 'whitespace-normalized'
                }
            };
        }

        // 输出不匹配，生成差异信息
        const diff = this._generateDiff(cleanActual, cleanExpected);

        return {
            success: false,
            message: '❌ 输出不匹配',
            details: {
                expected: cleanExpected,
                actual: cleanActual,
                diff: diff,
                matchType: 'none'
            }
        };
    }

    /**
     * 清理输出字符串
     */
    private _cleanOutput(output: string): string {
        return output
            .replace(/\r\n/g, '\n')  // 统一换行符
            .replace(/\r/g, '\n')    // 处理老式Mac换行符
            .trim();                 // 移除首尾空白
    }

    /**
     * 标准化空白字符
     */
    private _normalizeWhitespace(text: string): string {
        return text
            .replace(/\s+/g, ' ')    // 将多个空白字符替换为单个空格
            .trim();                 // 移除首尾空白
    }

    /**
     * 生成简单的差异信息
     */
    private _generateDiff(actual: string, expected: string): string {
        const actualLines = actual.split('\n');
        const expectedLines = expected.split('\n');

        let diff = '';
        const maxLines = Math.max(actualLines.length, expectedLines.length);

        for (let i = 0; i < maxLines; i++) {
            const actualLine = actualLines[i] || '';
            const expectedLine = expectedLines[i] || '';

            if (actualLine !== expectedLine) {
                diff += `第 ${i + 1} 行:\n`;
                diff += `期望: "${expectedLine}"\n`;
                diff += `实际: "${actualLine}"\n\n`;
            }
        }

        return diff || '输出长度或格式不匹配';
    }

    /**
     * 运行所有测试用例
     */
    private async _runAllTestCases() {
        if (this._testCases.length === 0) {
            this._updateResult('错误: 没有可用的测试用例');
            return;
        }

        const activeEditor = vscode.window.activeTextEditor;
        const filePath = activeEditor?.document.fileName;

        if (!filePath || !filePath.endsWith('.cpp')) {
            vscode.window.showErrorMessage('请先打开一个C++文件');
            this._updateResult('错误: 请先打开一个C++文件');
            return;
        }

        // 保存文件
        await activeEditor.document.save();

        // 重置所有测试用例的状态
        this._view?.webview.postMessage({
            type: 'resetAllTestCaseStatus'
        });

        let allResults = '';
        let passedCount = 0;
        const totalCount = this._testCases.length;

        for (let i = 0; i < this._testCases.length; i++) {
            const testCase = this._testCases[i];

            try {
                // 更新当前测试用例状态为运行中
                this._view?.webview.postMessage({
                    type: 'updateTestCaseStatus',
                    index: i,
                    status: 'running'
                });

                allResults += `\n=== 样例 ${i + 1} ===\n`;
                allResults += `输入:\n${testCase.input}\n\n`;

                // 运行程序
                const result = await this._cppRunner.runCppFile(filePath, testCase.input);
                allResults += `输出:\n${result}\n\n`;

                // 比对结果
                const compareResult = this._compareOutputs(result, testCase.output);

                if (compareResult.success) {
                    allResults += `✅ 通过\n`;
                    passedCount++;

                    // 更新测试用例状态为通过
                    this._view?.webview.postMessage({
                        type: 'updateTestCaseStatus',
                        index: i,
                        status: 'passed'
                    });
                } else {
                    allResults += `❌ 失败\n`;
                    allResults += `期望输出:\n${testCase.output}\n\n`;

                    if (compareResult.details?.diff) {
                        allResults += `差异:\n${compareResult.details.diff}\n`;
                    }

                    // 更新测试用例状态为失败
                    this._view?.webview.postMessage({
                        type: 'updateTestCaseStatus',
                        index: i,
                        status: 'failed'
                    });
                }

                allResults += `${'='.repeat(50)}\n`;

            } catch (error) {
                allResults += `❌ 运行错误: ${error}\n`;
                allResults += `${'='.repeat(50)}\n`;

                // 更新测试用例状态为错误
                this._view?.webview.postMessage({
                    type: 'updateTestCaseStatus',
                    index: i,
                    status: 'error'
                });
            }
        }

        // 添加总结
        const summary = `\n📊 总结: ${passedCount}/${totalCount} 个测试用例通过\n`;
        allResults = summary + allResults;

        this._updateResult(allResults);

        // 更新汇总结果
        this._view?.webview.postMessage({
            type: 'updateAllTestsSummary',
            passed: passedCount,
            total: totalCount
        });
    }

    /**
     * 运行 C++ 程序
     */
    private async _runCppWithInput(testInput: string) {
        const activeEditor = vscode.window.activeTextEditor;
        const filePath = activeEditor?.document.fileName;

        if (!filePath || !filePath.endsWith('.cpp')) {
            vscode.window.showErrorMessage('请先打开一个C++文件');
            this._updateResult('错误: 请先打开一个C++文件');
            return;
        }

        if (!testInput.trim()) {
            vscode.window.showErrorMessage('请输入测试用例');
            this._updateResult('错误: 请输入测试用例');
            return;
        }

        // 保存文件
        await activeEditor.document.save();

        // 显示正在运行状态
        this._updateResult('正在编译和运行...\n');

        // 如果有测试用例，更新当前选中的标签状态为运行中
        if (this._testCases.length > 0 && this._currentTestCaseIndex < this._testCases.length) {
            this._view?.webview.postMessage({
                type: 'updateTestCaseStatus',
                index: this._currentTestCaseIndex,
                status: 'running'
            });
        }

        try {
            const result = await this._cppRunner.runCppFile(filePath, testInput);
            this._updateResult(result);

            // 如果有可用的测试用例，自动进行比对
            if (this._testCases.length > 0 && this._currentTestCaseIndex < this._testCases.length) {
                await this._compareWithExpectedOutput(result, this._currentTestCaseIndex);

                // 根据比对结果更新标签状态
                const testCase = this._testCases[this._currentTestCaseIndex];
                const compareResultObj = this._compareOutputs(result, testCase.output);

                this._view?.webview.postMessage({
                    type: 'updateTestCaseStatus',
                    index: this._currentTestCaseIndex,
                    status: compareResultObj.success ? 'passed' : 'failed'
                });
            }
        } catch (error) {
            this._updateResult(`执行错误: ${error}`);

            // 如果有测试用例，更新当前选中的标签状态为错误
            if (this._testCases.length > 0 && this._currentTestCaseIndex < this._testCases.length) {
                this._view?.webview.postMessage({
                    type: 'updateTestCaseStatus',
                    index: this._currentTestCaseIndex,
                    status: 'error'
                });
            }
        }
    }

    /**
     * 更新结果显示
     */
    private _updateResult(result: string) {
        this._testResult = result;
        this._view?.webview.postMessage({
            type: 'updateResult',
            value: result
        });
    }

    /**
     * 生成 WebView 的 HTML 内容 - 专为侧边栏优化
     */
    private async _getHtmlForWebview(webview: vscode.Webview): Promise<string> {
        // 获取资源路径 - 优先尝试out目录（生产环境），然后尝试src目录（开发环境）
        const jsPathOut = vscode.Uri.joinPath(this._extensionUri, 'out', 'webview', 'testCaseSidebar.js');
        const htmlPathOut = vscode.Uri.joinPath(this._extensionUri, 'out', 'webview', 'testCaseSidebar.html');
        const jsPathSrc = vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'testCaseSidebar.js');
        const htmlPathSrc = vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'testCaseSidebar.html');

        let scriptUri: vscode.Uri;
        let htmlPath: vscode.Uri;

        try {
            // 优先尝试从out目录读取（生产环境）
            await vscode.workspace.fs.stat(htmlPathOut);
            htmlPath = htmlPathOut;
            scriptUri = webview.asWebviewUri(jsPathOut);
        } catch {
            // 如果out目录没有文件，从src目录读取（开发环境）
            htmlPath = htmlPathSrc;
            scriptUri = webview.asWebviewUri(jsPathSrc);
        }

        try {
            // 读取HTML文件内容
            const htmlContent = await vscode.workspace.fs.readFile(htmlPath);
            let htmlString = Buffer.from(htmlContent).toString('utf8');

            // 替换脚本URI占位符
            htmlString = htmlString.replace('{{SCRIPT_URI}}', scriptUri.toString());

            return htmlString;
        } catch (error) {
            console.error('Failed to read HTML file:', error);
            // 如果读取失败，返回一个基本的错误页面
            return `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <title>Error</title>
                </head>
                <body>
                    <p style="color: red;">Failed to load HTML template: ${error}</p>
                </body>
                </html>
            `;
        }
    }    /**
     * 显示视图
     */
    public show() {
        if (this._view) {
            this._view.show?.(true);
        }
    }
}
