import * as vscode from 'vscode';
import { CppRunner } from '../utils/cppRunner';

/**
 * 测试用例面板提供程序
 * 负责管理 WebView 侧边栏界面和用户交互
 */
export class TestCaseViewProvider implements vscode.WebviewViewProvider {
	public static readonly viewType = 'autotestcase.testCaseView';
	
	private _view?: vscode.WebviewView;
	private _testInput: string = '';
	private _testResult: string = '';
	private _cppRunner: CppRunner;

	constructor(private readonly _extensionUri: vscode.Uri) {
		this._cppRunner = new CppRunner();
	}

	/**
	 * 解析 WebView 视图
	 */
	public resolveWebviewView(
		webviewView: vscode.WebviewView,
		context: vscode.WebviewViewResolveContext,
		_token: vscode.CancellationToken,
	) {
		this._view = webviewView;

		webviewView.webview.options = {
			enableScripts: true,
			localResourceRoots: [this._extensionUri]
		};

		webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

		// 处理来自 webview 的消息
		webviewView.webview.onDidReceiveMessage(async (data) => {
			switch (data.type) {
				case 'updateInput':
					this._testInput = data.value;
					break;
				case 'runTest':
					await this._runCppWithInput(data.value);
					break;
				case 'clearInput':
					this._testInput = '';
					webviewView.webview.postMessage({ type: 'clearInput' });
					break;
				case 'clearResult':
					this._testResult = '';
					webviewView.webview.postMessage({ type: 'clearResult' });
					break;
			}
		});
	}

	/**
	 * 运行 C++ 程序并显示结果
	 */
	private async _runCppWithInput(testInput: string) {
		const activeEditor = vscode.window.activeTextEditor;

		if (!activeEditor || !activeEditor.document.fileName.endsWith('.cpp')) {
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
			const result = await this._cppRunner.runCppFile(activeEditor.document.fileName, testInput);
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
		if (this._view) {
			this._view.webview.postMessage({
				type: 'updateResult',
				value: result
			});
		}
	}

	/**
	 * 生成 WebView 的 HTML 内容
	 */
	private _getHtmlForWebview(webview: vscode.Webview) {
		return `<!DOCTYPE html>
			<html lang="en">
			<head>
				<meta charset="UTF-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				<title>测试用例输入</title>
				<style>
					body {
						font-family: var(--vscode-font-family);
						font-size: var(--vscode-font-size);
						color: var(--vscode-foreground);
						background-color: var(--vscode-editor-background);
						padding: 10px;
						margin: 0;
					}
					.container {
						display: flex;
						flex-direction: column;
						gap: 15px;
						height: 100vh;
					}
					.section {
						display: flex;
						flex-direction: column;
						gap: 8px;
					}
					.section-title {
						font-weight: bold;
						color: var(--vscode-foreground);
						font-size: 14px;
						padding: 4px 0;
						border-bottom: 1px solid var(--vscode-widget-border);
					}
					textarea {
						width: 100%;
						padding: 8px;
						border: 1px solid var(--vscode-input-border);
						background-color: var(--vscode-input-background);
						color: var(--vscode-input-foreground);
						font-family: var(--vscode-editor-font-family);
						font-size: var(--vscode-editor-font-size);
						resize: vertical;
						border-radius: 3px;
						box-sizing: border-box;
					}
					textarea:focus {
						outline: 1px solid var(--vscode-focusBorder);
						border-color: var(--vscode-focusBorder);
					}
					#testInput {
						min-height: 120px;
					}
					#testResult {
						min-height: 200px;
						font-family: var(--vscode-editor-font-family);
						background-color: var(--vscode-textCodeBlock-background);
						border: 1px solid var(--vscode-widget-border);
						color: var(--vscode-foreground);
						font-size: 12px;
						white-space: pre-wrap;
						word-wrap: break-word;
					}
					.button-group {
						display: flex;
						gap: 8px;
						flex-wrap: wrap;
					}
					button {
						padding: 6px 12px;
						border: 1px solid var(--vscode-button-border);
						background-color: var(--vscode-button-background);
						color: var(--vscode-button-foreground);
						cursor: pointer;
						border-radius: 3px;
						font-size: var(--vscode-font-size);
						flex: 1;
						min-width: 80px;
					}
					button:hover {
						background-color: var(--vscode-button-hoverBackground);
					}
					button:disabled {
						opacity: 0.6;
						cursor: not-allowed;
					}
					.primary-button {
						background-color: var(--vscode-button-background);
						color: var(--vscode-button-foreground);
					}
					.secondary-button {
						background-color: var(--vscode-button-secondaryBackground);
						color: var(--vscode-button-secondaryForeground);
					}
					.danger-button {
						background-color: var(--vscode-errorForeground);
						color: var(--vscode-editor-background);
					}
					.example {
						padding: 8px;
						background-color: var(--vscode-textCodeBlock-background);
						border-radius: 3px;
						font-size: 11px;
						border: 1px solid var(--vscode-widget-border);
					}
					.example-title {
						font-weight: bold;
						margin-bottom: 5px;
						color: var(--vscode-textLink-foreground);
					}
					.example-content {
						font-family: var(--vscode-editor-font-family);
						white-space: pre-line;
						color: var(--vscode-foreground);
					}
					.result-section {
						flex: 1;
						display: flex;
						flex-direction: column;
						min-height: 0;
					}
					.result-buttons {
						display: flex;
						gap: 5px;
						margin-bottom: 8px;
					}
					.result-buttons button {
						padding: 4px 8px;
						font-size: 11px;
						flex: none;
						min-width: 60px;
					}
				</style>
			</head>
			<body>
				<div class="container">
					<!-- 输入区域 -->
					<div class="section">
						<div class="section-title">📝 测试输入</div>
						<textarea 
							id="testInput" 
							placeholder="每行输入一个测试数据，例如：&#10;3&#10;1 2 3"
						></textarea>
						
						<div class="button-group">
							<button id="runBtn" class="primary-button">▶ 运行</button>
							<button id="clearInputBtn" class="secondary-button">🗑 清空输入</button>
						</div>

						<div class="example">
							<div class="example-title">💡 示例:</div>
							<div class="example-content">3
1 2 3</div>
						</div>
					</div>

					<!-- 结果区域 -->
					<div class="result-section">
						<div class="section-title">📊 运行结果</div>
						<div class="result-buttons">
							<button id="clearResultBtn" class="danger-button">清空结果</button>
						</div>
						<textarea 
							id="testResult" 
							readonly
							placeholder="运行结果将在这里显示..."
						></textarea>
					</div>
				</div>

				<script>
					const vscode = acquireVsCodeApi();
					const testInput = document.getElementById('testInput');
					const testResult = document.getElementById('testResult');
					const runBtn = document.getElementById('runBtn');
					const clearInputBtn = document.getElementById('clearInputBtn');
					const clearResultBtn = document.getElementById('clearResultBtn');

					// 保存输入状态
					testInput.addEventListener('input', () => {
						vscode.postMessage({
							type: 'updateInput',
							value: testInput.value
						});
						saveState();
					});

					// 运行按钮点击事件
					runBtn.addEventListener('click', () => {
						const inputValue = testInput.value.trim();
						if (!inputValue) {
							testResult.value = '错误: 请先输入测试用例';
							return;
						}
						
						runBtn.disabled = true;
						runBtn.textContent = '⏳ 运行中...';
						
						vscode.postMessage({
							type: 'runTest',
							value: inputValue
						});
					});

					// 清空输入按钮
					clearInputBtn.addEventListener('click', () => {
						testInput.value = '';
						vscode.postMessage({
							type: 'clearInput'
						});
						saveState();
					});

					// 清空结果按钮
					clearResultBtn.addEventListener('click', () => {
						testResult.value = '';
						vscode.postMessage({
							type: 'clearResult'
						});
						saveState();
					});

					// 监听来自扩展的消息
					window.addEventListener('message', event => {
						const message = event.data;
						switch (message.type) {
							case 'clearInput':
								testInput.value = '';
								break;
							case 'clearResult':
								testResult.value = '';
								break;
							case 'updateResult':
								testResult.value = message.value;
								runBtn.disabled = false;
								runBtn.textContent = '▶ 运行';
								// 滚动到结果区域底部
								testResult.scrollTop = testResult.scrollHeight;
								saveState();
								break;
						}
					});

					// 支持 Ctrl+Enter 快捷键运行
					testInput.addEventListener('keydown', (e) => {
						if (e.ctrlKey && e.key === 'Enter') {
							runBtn.click();
						}
					});

					// 状态管理
					function saveState() {
						vscode.setState({
							input: testInput.value,
							result: testResult.value
						});
					}

					// 恢复之前的状态
					const state = vscode.getState();
					if (state) {
						if (state.input) testInput.value = state.input;
						if (state.result) testResult.value = state.result;
					}
				</script>
			</body>
			</html>`;
	}

	/**
	 * 获取当前测试输入
	 */
	public getTestInput(): string {
		return this._testInput;
	}

	/**
	 * 获取当前测试结果
	 */
	public getTestResult(): string {
		return this._testResult;
	}

	/**
	 * 手动触发测试运行
	 */
	public runTest() {
		if (this._view && this._testInput.trim()) {
			this._runCppWithInput(this._testInput);
		}
	}
}
