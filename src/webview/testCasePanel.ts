import * as vscode from 'vscode';
import { CppRunner } from '../utils/cppRunner';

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
				localResourceRoots: [extensionUri],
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
			// TODO: 在这里实现具体的样例解析逻辑
			// 目前只是一个框架，实际的解析需要根据具体网站的格式来实现
			
			// 示例：模拟获取数据
			setTimeout(() => {
				const sampleData = `3
1 2 3`;
				
				// 将获取到的样例数据填入输入框
				this._testInput = sampleData;
				this._panel.webview.postMessage({
					type: 'setSampleData',
					value: sampleData
				});
				
				this._panel.webview.postMessage({
					type: 'updateFetchStatus',
					status: 'success',
					message: '样例数据获取成功！'
				});
			}, 1000);
			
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
		return `<!DOCTYPE html>
			<html lang="en">
			<head>
				<meta charset="UTF-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				<title>C++ 测试用例</title>
				<style>
					body {
						font-family: var(--vscode-font-family);
						font-size: var(--vscode-font-size);
						color: var(--vscode-foreground);
						background-color: var(--vscode-editor-background);
						padding: 20px;
						margin: 0;
					}
					.container {
						max-width: 1200px;
						margin: 0 auto;
						display: grid;
						grid-template-columns: 1fr 1fr;
						gap: 20px;
						min-height: calc(100vh - 40px);
					}
					.section {
						display: flex;
						flex-direction: column;
						gap: 12px;
					}
					.section-title {
						font-weight: bold;
						color: var(--vscode-foreground);
						font-size: 16px;
						padding: 8px 0;
						border-bottom: 2px solid var(--vscode-textLink-foreground);
						margin-bottom: 8px;
					}
					textarea {
						width: 100%;
						padding: 12px;
						border: 1px solid var(--vscode-input-border);
						background-color: var(--vscode-input-background);
						color: var(--vscode-input-foreground);
						font-family: var(--vscode-editor-font-family);
						font-size: var(--vscode-editor-font-size);
						resize: vertical;
						border-radius: 4px;
						box-sizing: border-box;
						line-height: 1.4;
					}
					textarea:focus {
						outline: 2px solid var(--vscode-focusBorder);
						border-color: var(--vscode-focusBorder);
					}
					#testInput {
						min-height: 200px;
					}
					#testResult {
						min-height: 300px;
						font-family: var(--vscode-editor-font-family);
						background-color: var(--vscode-textCodeBlock-background);
						border: 1px solid var(--vscode-widget-border);
						color: var(--vscode-foreground);
						font-size: 13px;
						white-space: pre-wrap;
						word-wrap: break-word;
						line-height: 1.5;
					}
					.button-group {
						display: flex;
						gap: 10px;
						flex-wrap: wrap;
					}
					button {
						padding: 8px 16px;
						border: 1px solid var(--vscode-button-border);
						background-color: var(--vscode-button-background);
						color: var(--vscode-button-foreground);
						cursor: pointer;
						border-radius: 4px;
						font-size: var(--vscode-font-size);
						font-weight: 500;
						transition: background-color 0.2s;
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
						padding: 12px;
						background-color: var(--vscode-textCodeBlock-background);
						border-radius: 4px;
						font-size: 12px;
						border: 1px solid var(--vscode-widget-border);
						margin-top: 8px;
					}
					.example-title {
						font-weight: bold;
						margin-bottom: 8px;
						color: var(--vscode-textLink-foreground);
					}
					.example-content {
						font-family: var(--vscode-editor-font-family);
						white-space: pre-line;
						color: var(--vscode-foreground);
						background-color: var(--vscode-input-background);
						padding: 8px;
						border-radius: 3px;
					}
					.result-buttons {
						display: flex;
						gap: 8px;
						margin-bottom: 12px;
					}
					.result-buttons button {
						padding: 6px 12px;
						font-size: 12px;
					}
					.status-bar {
						position: fixed;
						bottom: 0;
						left: 0;
						right: 0;
						background-color: var(--vscode-statusBar-background);
						color: var(--vscode-statusBar-foreground);
						padding: 4px 20px;
						font-size: 12px;
						border-top: 1px solid var(--vscode-widget-border);
					}
					
					@media (max-width: 800px) {
						.container {
							grid-template-columns: 1fr;
							gap: 15px;
						}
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
							<button id="runBtn" class="primary-button">▶ 运行测试</button>
							<button id="clearInputBtn" class="secondary-button">🗑 清空输入</button>
						</div>

						<div class="example">
							<div class="example-title">💡 示例输入:</div>
							<div class="example-content">3
1 2 3</div>
						</div>
					</div>

					<!-- 结果区域 -->
					<div class="section">
						<div class="section-title">📊 运行结果</div>
						<div class="result-buttons">
							<button id="clearResultBtn" class="danger-button">清空结果</button>
						</div>
						<textarea 
							id="testResult" 
							readonly
							placeholder="程序运行结果将在这里显示..."
						></textarea>
					</div>
				</div>

				<div class="status-bar">
					<span id="statusText">就绪 - 请输入测试用例并运行</span>
				</div>

				<script>
					const vscode = acquireVsCodeApi();
					const testInput = document.getElementById('testInput');
					const testResult = document.getElementById('testResult');
					const runBtn = document.getElementById('runBtn');
					const clearInputBtn = document.getElementById('clearInputBtn');
					const clearResultBtn = document.getElementById('clearResultBtn');
					const statusText = document.getElementById('statusText');

					// 保存输入状态
					testInput.addEventListener('input', () => {
						vscode.postMessage({
							type: 'updateInput',
							value: testInput.value
						});
						saveState();
						updateStatus();
					});

					// 运行按钮点击事件
					runBtn.addEventListener('click', () => {
						const inputValue = testInput.value.trim();
						if (!inputValue) {
							testResult.value = '错误: 请先输入测试用例';
							statusText.textContent = '错误: 请先输入测试用例';
							return;
						}
						
						runBtn.disabled = true;
						runBtn.textContent = '⏳ 运行中...';
						statusText.textContent = '正在编译和运行...';
						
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
						updateStatus();
					});

					// 清空结果按钮
					clearResultBtn.addEventListener('click', () => {
						testResult.value = '';
						vscode.postMessage({
							type: 'clearResult'
						});
						saveState();
						statusText.textContent = '结果已清空';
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
								runBtn.textContent = '▶ 运行测试';
								
								if (message.value.startsWith('错误:')) {
									statusText.textContent = '运行失败';
								} else if (message.value.includes('编译错误:')) {
									statusText.textContent = '编译失败';
								} else {
									statusText.textContent = '运行完成';
								}
								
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

					function updateStatus() {
						const lines = testInput.value.split('\\n').filter(line => line.trim());
						if (lines.length === 0) {
							statusText.textContent = '就绪 - 请输入测试用例';
						} else {
							statusText.textContent = \`已输入 \${lines.length} 行测试数据\`;
						}
					}

					// 恢复之前的状态
					const state = vscode.getState();
					if (state) {
						if (state.input) {
							testInput.value = state.input;
							updateStatus();
						}
						if (state.result) testResult.value = state.result;
					}

					// 初始状态更新
					updateStatus();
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
	 * 手动触发测试运行
	 */
	public runTest() {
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
