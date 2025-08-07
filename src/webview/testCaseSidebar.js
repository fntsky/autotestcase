// VS Code API
const vscode = acquireVsCodeApi();

// 全局变量
let testCases = [];
let activeTestCaseIndex = 0;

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

// 选择测试用例
function selectTestCase(index) {
    activeTestCaseIndex = index;
    vscode.postMessage({
        type: 'selectTestCase',
        index: index
    });
}

// 创建测试用例选项卡
function createTestCaseTabs(testCaseList) {
    testCases = testCaseList;
    const tabsContainer = document.getElementById('testCaseTabs');

    if (testCases.length <= 1) {
        tabsContainer.classList.remove('show');
        return;
    }

    tabsContainer.classList.add('show');
    tabsContainer.innerHTML = '';

    testCases.forEach((testCase, index) => {
        const tab = document.createElement('div');
        tab.className = 'test-case-tab';
        tab.textContent = `样例 ${index + 1}`;
        tab.onclick = () => selectTestCase(index);

        if (index === 0) {
            tab.classList.add('active');
        }

        tabsContainer.appendChild(tab);
    });
}

// 设置活跃选项卡
function setActiveTab(index) {
    const tabs = document.querySelectorAll('.test-case-tab');
    tabs.forEach((tab, i) => {
        if (i === index) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });
    activeTestCaseIndex = index;
} function clearResult() {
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
        case 'setTestCases':
            createTestCaseTabs(message.testCases);
            break;
        case 'setActiveTab':
            setActiveTab(message.index);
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
