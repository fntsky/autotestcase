import * as vscode from 'vscode';
import { CppRunner } from '../utils/cppRunner';
import { parseOJUrl, TestCase } from '../api';

/**
 * 测试用例 WebView 面板
 * 提供独立的测试用例输入和结果显示窗口
 */
export class TestCasePanel {
	public static readonly viewType = 'autotestcase.testCasePanel';

	private static _instances: Map<string, TestCasePanel> = new Map();
	private _panel: vscode.WebviewPanel;
	private _extensionUri: vscode.Uri;
	private _testInput: string = '';
	private _testResult: string = '';
	private _cppRunner: CppRunner;
	private _currentFilePath?: string;

	/**
	 * 创建或显示测试用例面板
	 */
	public static createOrShow(extensionUri: vscode.Uri, filePath?: string): TestCasePanel {
		const column = vscode.window.activeTextEditor
			? vscode.ViewColumn.Beside
			: vscode.ViewColumn.One;

		// 如果已经有面板存在，就显示它
		const key = filePath || 'default';
		if (TestCasePanel._instances.has(key)) {
			const existingPanel = TestCasePanel._instances.get(key)!;
			existingPanel._panel.reveal(column);
			return existingPanel;
		}

		// 否则创建新面板
		const panel = vscode.window.createWebviewPanel(
			TestCasePanel.viewType,
			'C++ 测试用例',
			column,
			{
				enableScripts: true,
				localResourceRoots: [
					vscode.Uri.joinPath(extensionUri, 'src', 'webview')
				],
				retainContextWhenHidden: true
			}
		);

		return new TestCasePanel(panel, extensionUri, filePath);
	}

	private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, filePath?: string) {
		this._panel = panel;
		this._extensionUri = extensionUri;
		this._currentFilePath = filePath;
		this._cppRunner = new CppRunner();

		// 设置初始 HTML 内容
		this._update();

		// 监听面板销毁事件
		this._panel.onDidDispose(() => this.dispose(), null);

		// 处理来自 webview 的消息
		this._panel.webview.onDidReceiveMessage(
			async (message) => {
				switch (message.type) {
					case 'updateInput':
						this._testInput = message.value;
						break;
					case 'runTest':
						await this._runCppWithInput(message.value);
						break;
					case 'clearInput':
						this._testInput = '';
						this._panel.webview.postMessage({ type: 'clearInput' });
						break;
					case 'clearResult':
						this._testResult = '';
						this._panel.webview.postMessage({ type: 'clearResult' });
						break;
					case 'fetchSample':
						await this._fetchSampleFromUrl(message.url);
						break;
				}
			}
		);

		// 保存实例
		const key = filePath || 'default';
		TestCasePanel._instances.set(key, this);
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
		this._panel.webview.postMessage({
			type: 'updateFetchStatus',
			status: 'fetching',
			message: '正在获取样例数据...'
		});

		try {
			// 使用新的解析器框架
			const result = await parseOJUrl(url);

			if (result.success && result.data) {
				const { testCases, title } = result.data;

				if (testCases.length > 0) {
					// 合并所有测试用例的输入
					const combinedInput = testCases.map((testCase: TestCase, index: number) => {
						if (testCases.length > 1) {
							return `// ${testCase.description || `测试用例 ${index + 1}`}\n${testCase.input}`;
						}
						return testCase.input;
					}).join('\n\n');

					// 将获取到的样例数据填入输入框
					this._testInput = combinedInput;
					this._panel.webview.postMessage({
						type: 'setSampleData',
						value: combinedInput
					});

					this._panel.webview.postMessage({
						type: 'updateFetchStatus',
						status: 'success',
						message: `成功获取 ${testCases.length} 个样例！题目: ${title}`
					});
				} else {
					this._panel.webview.postMessage({
						type: 'updateFetchStatus',
						status: 'error',
						message: '未找到样例数据'
					});
				}
			} else {
				this._panel.webview.postMessage({
					type: 'updateFetchStatus',
					status: 'error',
					message: result.error || '解析失败'
				});
			}

		} catch (error) {
			this._panel.webview.postMessage({
				type: 'updateFetchStatus',
				status: 'error',
				message: `获取失败: ${error}`
			});
		}
	}

	/**
	 * 运行 C++ 程序
	 */
	private async _runCppWithInput(testInput: string) {
		// 获取当前活动编辑器或使用指定文件
		const activeEditor = vscode.window.activeTextEditor;
		const filePath = this._currentFilePath || activeEditor?.document.fileName;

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

		// 如果是活动编辑器的文件，先保存
		if (activeEditor && activeEditor.document.fileName === filePath) {
			await activeEditor.document.save();
		}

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
		this._panel.webview.postMessage({
			type: 'updateResult',
			value: result
		});
	}

	/**
	 * 更新 WebView 内容
	 */
	private _update() {
		this._panel.webview.html = this._getHtmlForWebview();
	}

	/**
	 * 生成 WebView 的 HTML 内容
	 */
	private _getHtmlForWebview() {
		// 读取 HTML 模板文件
		const htmlPath = vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'testCasePanel.html');
		const jsPath = vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'testCasePanel.js');

		// 获取脚本文件的 webview URI
		const scriptUri = this._panel.webview.asWebviewUri(jsPath);

		try {
			// 读取 HTML 文件内容
			let htmlContent = require('fs').readFileSync(htmlPath.fsPath, 'utf8');

			// 替换脚本 URI 占位符
			htmlContent = htmlContent.replace('{{SCRIPT_URI}}', scriptUri.toString());

			return htmlContent;
		} catch (error) {
			// 如果读取失败，返回一个简单的错误页面
			return `
				<!DOCTYPE html>
				<html>
				<head>
					<meta charset="UTF-8">
					<title>错误</title>
				</head>
				<body>
					<h1>无法加载 WebView 内容</h1>
					<p>错误: ${error}</p>
				</body>
				</html>
			`;
		}
	}

	/**
	 * 获取当前测试输入
	 */
	public getTestInput(): string {
		return this._testInput;
	}

	/**
	 * 手动触发测试运行
	 */
	public runTest(): void {
		if (this._testInput.trim()) {
			this._runCppWithInput(this._testInput);
		}
	}

	/**
	 * 销毁面板
	 */
	public dispose() {
		const key = this._currentFilePath || 'default';
		TestCasePanel._instances.delete(key);

		this._panel.dispose();
	}
}
