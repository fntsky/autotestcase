// VS Code API
const vscode = acquireVsCodeApi();

// 全局函数供HTML调用
function fetchSample() {
    const urlInput = document.getElementById('urlInput');
    const url = urlInput.value.trim();

    if (!url) {
        updateFetchStatus('error', '请输入有效的链接');
        return;
    }

    updateFetchStatus('fetching', '正在获取样例数据...');

    vscode.postMessage({
        type: 'fetchSample',
        url: url
    });
}

function runTest() {
    const testInput = document.getElementById('testInput');
    const input = testInput.value.trim();

    if (!input) {
        updateResult('错误: 请输入测试用例');
        return;
    }

    vscode.postMessage({
        type: 'runTest',
        value: input
    });
}

function clearInput() {
    const testInput = document.getElementById('testInput');
    testInput.value = '';

    vscode.postMessage({
        type: 'clearInput'
    });
}

function clearResult() {
    const testResult = document.getElementById('testResult');
    testResult.value = '';

    vscode.postMessage({
        type: 'clearResult'
    });
}

// 更新获取状态
function updateFetchStatus(status, message) {
    const fetchStatus = document.getElementById('fetchStatus');
    fetchStatus.className = `fetch-status ${status}`;
    fetchStatus.textContent = message;
}

// 更新结果显示
function updateResult(result) {
    const testResult = document.getElementById('testResult');
    testResult.value = result;
}

// 监听来自扩展的消息
window.addEventListener('message', event => {
    const message = event.data;

    switch (message.type) {
        case 'updateFetchStatus':
            updateFetchStatus(message.status, message.message);
            break;
        case 'setSampleData':
            const testInput = document.getElementById('testInput');
            testInput.value = message.value;
            break;
        case 'updateResult':
            updateResult(message.value);
            break;
        case 'clearInput':
            const inputElement = document.getElementById('testInput');
            inputElement.value = '';
            break;
        case 'clearResult':
            const resultElement = document.getElementById('testResult');
            resultElement.value = '';
            break;
    }
});

// 监听输入变化
document.addEventListener('DOMContentLoaded', () => {
    const testInput = document.getElementById('testInput');
    const urlInput = document.getElementById('urlInput');

    if (testInput) {
        testInput.addEventListener('input', () => {
            vscode.postMessage({
                type: 'updateInput',
                value: testInput.value
            });
        });
    }

    if (urlInput) {
        urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                fetchSample();
            }
        });
    }
});
