// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { CommandHandler } from './commands/commandHandler';
import { TestCaseSidebarProvider } from './webview/testCaseSidebarProvider';

/**
 * 扩展激活函数
 * 当扩展被激活时调用此方法
 * @param context 扩展上下文
 */
export function activate(context: vscode.ExtensionContext) {
	// 输出激活信息
	console.log('Congratulations, your extension "autotestcase" is now active!');

	// 先创建测试用例侧边栏视图提供器
	const testCaseSidebarProvider = new TestCaseSidebarProvider(context.extensionUri);

	// 创建命令处理器并注册所有命令（传入侧边栏提供器）
	const commandHandler = new CommandHandler(context.extensionUri, testCaseSidebarProvider);
	commandHandler.registerCommands(context);

	// 注册测试用例侧边栏视图提供器
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(
			TestCaseSidebarProvider.viewType,
			testCaseSidebarProvider,
			{
				webviewOptions: {
					retainContextWhenHidden: true
				}
			}
		)
	);

	// 注册命令来显示测试用例辅助侧边栏
	context.subscriptions.push(
		vscode.commands.registerCommand('autotestcase.showTestCaseView', () => {
			// 显示辅助侧边栏
			vscode.commands.executeCommand('workbench.action.toggleAuxiliaryBar');
			// 然后显示我们的视图
			vscode.commands.executeCommand('workbench.view.extension.autotestcase-auxiliary');
		})
	);
}

/**
 * 扩展停用函数
 * 当扩展被停用时调用此方法
 */
export function deactivate() {
	// 清理资源（如果需要的话）
}
