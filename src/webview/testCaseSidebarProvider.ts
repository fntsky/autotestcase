import * as vscode from 'vscode';
import { CppRunner } from '../utils/cppRunner';
import { parseOJUrl, TestCase } from '../api';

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

    constructor(private readonly _extensionUri: vscode.Uri) {
        this._cppRunner = new CppRunner();
    }

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(this._extensionUri, 'src', 'webview')
            ]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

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

        try {
            const result = await this._cppRunner.runCppFile(filePath, testInput);
            this._updateResult(result);
        } catch (error) {
            this._updateResult(`执行错误: ${error}`);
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
    private _getHtmlForWebview(webview: vscode.Webview) {
        const jsPath = vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'testCaseSidebar.js');
        const scriptUri = webview.asWebviewUri(jsPath);

        return `
            <!DOCTYPE html>
            <html lang="zh-CN">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>测试用例</title>
                <style>
                    body {
                        font-family: var(--vscode-font-family);
                        font-size: var(--vscode-font-size);
                        color: var(--vscode-foreground);
                        background-color: var(--vscode-sideBar-background);
                        padding: 12px;
                        margin: 0;
                        overflow-y: auto;
                    }

                    .container {
                        display: flex;
                        flex-direction: column;
                        gap: 16px;
                    }

                    .section {
                        display: flex;
                        flex-direction: column;
                        gap: 8px;
                    }

                    .section-title {
                        font-weight: 600;
                        color: var(--vscode-sideBarTitle-foreground);
                        font-size: 13px;
                        padding: 8px 0 4px 0;
                        border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border);
                        margin: 0;
                        display: flex;
                        align-items: center;
                        gap: 6px;
                    }

                    textarea {
                        width: 100%;
                        padding: 8px;
                        border: 1px solid var(--vscode-input-border);
                        background-color: var(--vscode-input-background);
                        color: var(--vscode-input-foreground);
                        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
                        font-size: 12px;
                        resize: vertical;
                        border-radius: 4px;
                        box-sizing: border-box;
                        line-height: 1.4;
                    }

                    textarea:focus {
                        outline: 1px solid var(--vscode-focusBorder);
                        border-color: var(--vscode-focusBorder);
                    }

                    #testInput {
                        min-height: 100px;
                        max-height: 200px;
                    }

                    #testResult {
                        min-height: 120px;
                        max-height: 250px;
                        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
                        background-color: var(--vscode-terminal-background);
                        color: var(--vscode-terminal-foreground);
                        border: 1px solid var(--vscode-widget-border);
                        font-size: 11px;
                        white-space: pre-wrap;
                        word-wrap: break-word;
                        line-height: 1.3;
                    }

                    .url-section {
                        background-color: var(--vscode-sideBarSectionHeader-background);
                        border: 1px solid var(--vscode-sideBarSectionHeader-border);
                        border-radius: 6px;
                        padding: 12px;
                    }

                    #urlInput {
                        min-height: 36px;
                        margin-bottom: 8px;
                        font-size: 12px;
                    }

                    .button-group {
                        display: flex;
                        gap: 6px;
                        flex-wrap: wrap;
                    }

                    button {
                        padding: 8px 12px;
                        border: 1px solid var(--vscode-button-border);
                        background-color: var(--vscode-button-background);
                        color: var(--vscode-button-foreground);
                        cursor: pointer;
                        border-radius: 4px;
                        font-size: 12px;
                        flex: 1;
                        min-width: 0;
                        font-weight: 500;
                        transition: background-color 0.1s ease;
                    }

                    button:hover {
                        background-color: var(--vscode-button-hoverBackground);
                    }

                    .primary-button {
                        background-color: var(--vscode-button-secondaryBackground);
                        border-color: var(--vscode-button-secondaryBorder);
                        font-weight: bold;
                    }

                    .primary-button:hover {
                        background-color: var(--vscode-button-secondaryHoverBackground);
                    }

                    .fetch-status {
                        font-size: 11px;
                        padding: 6px 8px;
                        border-radius: 4px;
                        margin-top: 6px;
                        display: none;
                        text-align: center;
                    }

                    .fetch-status.success {
                        background-color: var(--vscode-testing-iconPassed);
                        color: white;
                        display: block;
                    }

                    .fetch-status.error {
                        background-color: var(--vscode-testing-iconFailed);
                        color: white;
                        display: block;
                    }

                    .fetch-status.fetching {
                        background-color: var(--vscode-testing-iconQueued);
                        color: white;
                        display: block;
                    }

                    /* 测试用例选项卡样式 */
                    .test-case-tabs {
                        display: none; /* 默认隐藏，有多个测试用例时显示 */
                        flex-direction: row;
                        gap: 4px;
                        margin-bottom: 8px;
                        overflow-x: auto;
                        padding: 2px 0;
                    }

                    .test-case-tabs.show {
                        display: flex;
                    }

                    .test-case-tab {
                        padding: 4px 8px;
                        border: 1px solid var(--vscode-button-border);
                        background-color: var(--vscode-button-secondaryBackground);
                        color: var(--vscode-button-secondaryForeground);
                        cursor: pointer;
                        border-radius: 3px;
                        font-size: 10px;
                        white-space: nowrap;
                        min-width: 0;
                        flex-shrink: 0;
                        text-align: center;
                    }

                    .test-case-tab:hover {
                        background-color: var(--vscode-button-secondaryHoverBackground);
                    }

                    .test-case-tab.active {
                        background-color: var(--vscode-button-background);
                        color: var(--vscode-button-foreground);
                        border-color: var(--vscode-button-border);
                    }

                    /* 侧边栏专用样式优化 */
                    @media (max-width: 400px) {
                        .button-group {
                            flex-direction: column;
                        }
                        
                        button {
                            width: 100%;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <!-- URL输入区域 -->
                    <div class="section url-section">
                        <div class="section-title">🔗 从OJ链接获取样例</div>
                        <textarea id="urlInput" placeholder="粘贴洛谷、Codeforces等OJ题目链接"></textarea>
                        <div class="button-group">
                            <button onclick="fetchSample()">获取样例</button>
                        </div>
                        <div id="fetchStatus" class="fetch-status"></div>
                    </div>

                    <!-- 测试输入区域 -->
                    <div class="section">
                        <div class="section-title">📝 测试输入</div>
                        <!-- 测试用例选项卡 -->
                        <div id="testCaseTabs" class="test-case-tabs">
                            <!-- 动态生成的选项卡将插入这里 -->
                        </div>
                        <textarea id="testInput" placeholder="在此输入测试用例数据..."></textarea>
                        <div class="button-group">
                            <button class="primary-button" onclick="runTest()">▶ 运行</button>
                            <button onclick="clearInput()">清空输入</button>
                        </div>
                    </div>

                    <!-- 结果显示区域 -->
                    <div class="section">
                        <div class="section-title">📄 运行结果</div>
                        <textarea id="testResult" readonly placeholder="运行结果将在这里显示..."></textarea>
                        <div class="button-group">
                            <button onclick="clearResult()">清空结果</button>
                        </div>
                    </div>
                </div>

                <script src="${scriptUri}"></script>
            </body>
            </html>
        `;
    }

    /**
     * 显示视图
     */
    public show() {
        if (this._view) {
            this._view.show?.(true);
        }
    }
}
