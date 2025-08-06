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
						padding: 0;
						margin: 0;
						height: 100vh;
						display: flex;
						flex-direction: column;
					}
					
					/* 选项卡样式 */
					.tab-container {
						display: flex;
						background-color: var(--vscode-tab-inactiveBackground);
						border-bottom: 1px solid var(--vscode-widget-border);
					}
					.tab {
						padding: 12px 20px;
						cursor: pointer;
						border: none;
						background-color: var(--vscode-tab-inactiveBackground);
						color: var(--vscode-tab-inactiveForeground);
						font-size: var(--vscode-font-size);
						border-right: 1px solid var(--vscode-widget-border);
						transition: all 0.2s;
					}
					.tab:hover {
						background-color: var(--vscode-tab-hoverBackground);
					}
					.tab.active {
						background-color: var(--vscode-tab-activeBackground);
						color: var(--vscode-tab-activeForeground);
						border-bottom: 2px solid var(--vscode-textLink-foreground);
					}
					
					/* 选项卡内容 */
					.tab-content {
						flex: 1;
						display: none;
						padding: 20px;
						overflow-y: auto;
					}
					.tab-content.active {
						display: block;
					}
					
					.container {
						max-width: 1200px;
						margin: 0 auto;
						display: grid;
						grid-template-columns: 1fr 1fr;
						gap: 20px;
						min-height: calc(100vh - 120px);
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
					
					/* 链接获取样例区域样式 */
					.url-input-container {
						display: flex;
						flex-direction: column;
						gap: 12px;
						padding: 20px;
						background-color: var(--vscode-inputOption-activeBackground);
						border-radius: 8px;
						border: 1px solid var(--vscode-widget-border);
					}
					.url-input-section {
						display: flex;
						gap: 10px;
						align-items: flex-end;
					}
					#urlInput {
						flex: 1;
						min-height: 36px;
						resize: none;
					}
					.fetch-status {
						padding: 8px 12px;
						border-radius: 4px;
						font-size: 13px;
						margin-top: 8px;
						display: none;
					}
					.fetch-status.success {
						background-color: var(--vscode-terminal-ansiGreen);
						color: var(--vscode-editor-background);
						display: block;
					}
					.fetch-status.error {
						background-color: var(--vscode-errorForeground);
						color: var(--vscode-editor-background);
						display: block;
					}
					.fetch-status.fetching {
						background-color: var(--vscode-textLink-foreground);
						color: var(--vscode-editor-background);
						display: block;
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
						background-color: var(--vscode-statusBar-background);
						color: var(--vscode-statusBar-foreground);
						padding: 4px 20px;
						font-size: 12px;
						border-top: 1px solid var(--vscode-widget-border);
						flex-shrink: 0;
					}
					
					@media (max-width: 800px) {
						.container {
							grid-template-columns: 1fr;
							gap: 15px;
						}
						.url-input-section {
							flex-direction: column;
							align-items: stretch;
						}
					}
				</style>
			</head>
			<body>
				<!-- 选项卡 -->
				<div class="tab-container">
					<button class="tab active" data-tab="manual">📝 手动输入</button>
					<button class="tab" data-tab="fetch">🔗 链接获取</button>
				</div>
				
				<!-- 手动输入选项卡 -->
				<div class="tab-content active" id="manual-tab">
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
				</div>
				
				<!-- 链接获取选项卡 -->
				<div class="tab-content" id="fetch-tab">
					<div class="container">
						<!-- URL 输入区域 -->
						<div class="section">
							<div class="section-title">🔗 从链接获取样例</div>
							
							<div class="url-input-container">
								<div class="url-input-section">
									<textarea 
										id="urlInput" 
										placeholder="请输入题目链接，例如：&#10;https://codeforces.com/problemset/problem/1/A&#10;或者其他 OJ 题目链接"
										rows="2"
									></textarea>
									<button id="fetchBtn" class="primary-button">🔍 获取样例</button>
								</div>
								
								<div id="fetchStatus" class="fetch-status"></div>
								
								<div class="example">
									<div class="example-title">🔧 支持的网站:</div>
									<div class="example-content">• Codeforces
• AtCoder
• Luogu
• HDU OJ
• 其他主流 OJ 平台</div>
								</div>
							</div>
							
							<textarea 
								id="fetchedInput" 
								placeholder="从链接获取的样例数据将显示在这里..."
								readonly
							></textarea>
							
							<div class="button-group">
								<button id="useFetchedBtn" class="primary-button">📋 使用此样例</button>
								<button id="runFetchedBtn" class="primary-button">▶ 直接运行</button>
								<button id="clearFetchedBtn" class="secondary-button">🗑 清空</button>
							</div>
						</div>

						<!-- 结果区域 -->
						<div class="section">
							<div class="section-title">📊 运行结果</div>
							<div class="result-buttons">
								<button id="clearFetchResultBtn" class="danger-button">清空结果</button>
							</div>
							<textarea 
								id="fetchResult" 
								readonly
								placeholder="程序运行结果将在这里显示..."
							></textarea>
						</div>
					</div>
				</div>

				<div class="status-bar">
					<span id="statusText">就绪 - 请选择输入方式</span>
				</div>

				<script>
					const vscode = acquireVsCodeApi();
					
					// 页面元素
					const tabs = document.querySelectorAll('.tab');
					const tabContents = document.querySelectorAll('.tab-content');
					
					// 手动输入选项卡元素
					const testInput = document.getElementById('testInput');
					const testResult = document.getElementById('testResult');
					const runBtn = document.getElementById('runBtn');
					const clearInputBtn = document.getElementById('clearInputBtn');
					const clearResultBtn = document.getElementById('clearResultBtn');
					
					// 链接获取选项卡元素
					const urlInput = document.getElementById('urlInput');
					const fetchBtn = document.getElementById('fetchBtn');
					const fetchStatus = document.getElementById('fetchStatus');
					const fetchedInput = document.getElementById('fetchedInput');
					const useFetchedBtn = document.getElementById('useFetchedBtn');
					const runFetchedBtn = document.getElementById('runFetchedBtn');
					const clearFetchedBtn = document.getElementById('clearFetchedBtn');
					const fetchResult = document.getElementById('fetchResult');
					const clearFetchResultBtn = document.getElementById('clearFetchResultBtn');
					
					const statusText = document.getElementById('statusText');

					// 选项卡切换
					tabs.forEach(tab => {
						tab.addEventListener('click', () => {
							const targetTab = tab.getAttribute('data-tab');
							
							// 更新选项卡样式
							tabs.forEach(t => t.classList.remove('active'));
							tab.classList.add('active');
							
							// 更新内容显示
							tabContents.forEach(content => {
								content.classList.remove('active');
								if (content.id === targetTab + '-tab') {
									content.classList.add('active');
								}
							});
							
							// 更新状态栏
							if (targetTab === 'manual') {
								statusText.textContent = '手动输入模式 - 请输入测试用例并运行';
							} else {
								statusText.textContent = '链接获取模式 - 请输入题目链接获取样例';
							}
						});
					});

					// 手动输入相关事件
					testInput.addEventListener('input', () => {
						vscode.postMessage({
							type: 'updateInput',
							value: testInput.value
						});
						saveState();
						updateStatus();
					});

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

					clearInputBtn.addEventListener('click', () => {
						testInput.value = '';
						vscode.postMessage({
							type: 'clearInput'
						});
						saveState();
						updateStatus();
					});

					clearResultBtn.addEventListener('click', () => {
						testResult.value = '';
						vscode.postMessage({
							type: 'clearResult'
						});
						saveState();
						statusText.textContent = '结果已清空';
					});

					// 链接获取相关事件
					fetchBtn.addEventListener('click', () => {
						const url = urlInput.value.trim();
						if (!url) {
							updateFetchStatus('error', '请输入有效的链接');
							return;
						}
						
						fetchBtn.disabled = true;
						fetchBtn.textContent = '⏳ 获取中...';
						
						vscode.postMessage({
							type: 'fetchSample',
							url: url
						});
					});

					useFetchedBtn.addEventListener('click', () => {
						if (fetchedInput.value.trim()) {
							testInput.value = fetchedInput.value;
							vscode.postMessage({
								type: 'updateInput',
								value: testInput.value
							});
							
							// 切换到手动输入选项卡
							document.querySelector('.tab[data-tab="manual"]').click();
							statusText.textContent = '样例已复制到手动输入区域';
						}
					});

					runFetchedBtn.addEventListener('click', () => {
						const inputValue = fetchedInput.value.trim();
						if (!inputValue) {
							fetchResult.value = '错误: 没有可运行的样例数据';
							statusText.textContent = '错误: 没有可运行的样例数据';
							return;
						}
						
						runFetchedBtn.disabled = true;
						runFetchedBtn.textContent = '⏳ 运行中...';
						statusText.textContent = '正在编译和运行...';
						
						vscode.postMessage({
							type: 'runTest',
							value: inputValue
						});
					});

					clearFetchedBtn.addEventListener('click', () => {
						fetchedInput.value = '';
						updateFetchStatus('', '');
					});

					clearFetchResultBtn.addEventListener('click', () => {
						fetchResult.value = '';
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
								fetchResult.value = '';
								break;
							case 'updateResult':
								// 更新当前活动选项卡的结果
								const activeTab = document.querySelector('.tab.active').getAttribute('data-tab');
								if (activeTab === 'manual') {
									testResult.value = message.value;
								} else {
									fetchResult.value = message.value;
								}
								
								// 重置运行按钮
								runBtn.disabled = false;
								runBtn.textContent = '▶ 运行测试';
								runFetchedBtn.disabled = false;
								runFetchedBtn.textContent = '▶ 直接运行';
								
								if (message.value.startsWith('错误:')) {
									statusText.textContent = '运行失败';
								} else if (message.value.includes('编译错误:')) {
									statusText.textContent = '编译失败';
								} else {
									statusText.textContent = '运行完成';
								}
								
								saveState();
								break;
							case 'setSampleData':
								fetchedInput.value = message.value;
								statusText.textContent = '样例数据获取成功';
								break;
							case 'updateFetchStatus':
								updateFetchStatus(message.status, message.message);
								fetchBtn.disabled = false;
								fetchBtn.textContent = '🔍 获取样例';
								break;
						}
					});

					// 辅助函数
					function updateFetchStatus(status, message) {
						fetchStatus.className = 'fetch-status ' + status;
						fetchStatus.textContent = message;
						if (status === '') {
							fetchStatus.style.display = 'none';
						}
					}

					// 支持 Ctrl+Enter 快捷键运行
					testInput.addEventListener('keydown', (e) => {
						if (e.ctrlKey && e.key === 'Enter') {
							runBtn.click();
						}
					});

					fetchedInput.addEventListener('keydown', (e) => {
						if (e.ctrlKey && e.key === 'Enter') {
							runFetchedBtn.click();
						}
					});

					// 状态管理
					function saveState() {
						vscode.setState({
							input: testInput.value,
							result: testResult.value,
							fetchedInput: fetchedInput.value,
							fetchResult: fetchResult.value
						});
					}

					function updateStatus() {
						const inputLength = testInput.value.length;
						if (inputLength === 0) {
							statusText.textContent = '请输入测试用例';
						} else {
							statusText.textContent = \`已输入 \${inputLength} 个字符 - 按 Ctrl+Enter 运行\`;
						}
					}

					// 恢复状态
					const previousState = vscode.getState();
					if (previousState) {
						testInput.value = previousState.input || '';
						testResult.value = previousState.result || '';
						fetchedInput.value = previousState.fetchedInput || '';
						fetchResult.value = previousState.fetchResult || '';
						updateStatus();
					}

					// 初始化状态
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
