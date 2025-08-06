import * as vscode from 'vscode';
import { TestCaseViewProvider } from '../webview/testCaseProvider';

/**
 * 命令处理器
 * 负责注册和处理所有扩展命令
 */
export class CommandHandler {
	
	constructor(private testCaseProvider: TestCaseViewProvider) {}

	/**
	 * 注册所有命令
	 * @param context 扩展上下文
	 */
	public registerCommands(context: vscode.ExtensionContext): void {
		// Hello World 命令
		const helloWorldCommand = vscode.commands.registerCommand('autotestcase.helloWorld', () => {
			vscode.window.showInformationMessage('Hello from AutoTestCase!');
		});

		// 运行 C++ 程序命令
		const runCppCommand = vscode.commands.registerCommand('autotestcase.runCppWithInput', async () => {
			await this.handleRunCppCommand();
		});

		// 打开测试用例面板命令
		const openPanelCommand = vscode.commands.registerCommand('autotestcase.openTestCasePanel', () => {
			vscode.commands.executeCommand('autotestcase-explorer.focus');
		});

		// 注册所有命令到上下文
		context.subscriptions.push(helloWorldCommand);
		context.subscriptions.push(runCppCommand);
		context.subscriptions.push(openPanelCommand);
	}

	/**
	 * 处理运行 C++ 程序命令
	 */
	private async handleRunCppCommand(): Promise<void> {
		const activeEditor = vscode.window.activeTextEditor;

		// 检查是否打开了 C++ 文件
		if (!activeEditor || !activeEditor.document.fileName.endsWith('.cpp')) {
			vscode.window.showErrorMessage('请先打开一个C++文件');
			return;
		}

		// 检查是否有输入数据
		const testInput = this.testCaseProvider.getTestInput();
		if (!testInput.trim()) {
			vscode.window.showInformationMessage(
				'请在侧边栏的测试用例面板中输入测试数据，然后点击运行按钮',
				'打开面板'
			).then(selection => {
				if (selection === '打开面板') {
					vscode.commands.executeCommand('autotestcase-explorer.focus');
				}
			});
			return;
		}

		// 触发侧边栏中的运行逻辑
		this.testCaseProvider.runTest();
	}
}
