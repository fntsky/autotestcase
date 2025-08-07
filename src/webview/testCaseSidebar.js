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

    // 清空当前测试用例的状态
    if (testCases.length > 0 && activeTestCaseIndex >= 0) {
        updateTestCaseStatus(activeTestCaseIndex, '');
    }

    vscode.postMessage({
        type: 'clearInput'
    });
}

// 选择测试用例
function selectTestCase(index) {
    activeTestCaseIndex = index;

    // 隐藏之前的比对结果（但不清空状态）
    hideCompareResult();

    vscode.postMessage({
        type: 'selectTestCase',
        index: index
    });
}

// 创建测试用例选项卡
function createTestCaseTabs(testCaseList) {
    testCases = testCaseList;
    const tabsContainer = document.getElementById('testCaseTabs');

    // 如果没有测试用例，隐藏选项卡
    if (testCases.length === 0) {
        tabsContainer.classList.remove('show');
        return;
    }

    // 始终显示选项卡，即使只有一个样例
    tabsContainer.classList.add('show');
    tabsContainer.innerHTML = '';

    testCases.forEach((testCase, index) => {
        const tab = document.createElement('div');
        tab.className = 'test-case-tab';
        tab.innerHTML = `
            <span class="tab-text">样例 ${index + 1}</span>
            <span class="tab-status" id="tabStatus${index}"></span>
        `;
        tab.onclick = () => selectTestCase(index);
        tab.setAttribute('data-index', index);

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
}

function clearResult() {
    const testResult = document.getElementById('testResult');
    testResult.value = '';

    // 清空比对结果
    hideCompareResult();

    // 清空当前测试用例的状态
    if (testCases.length > 0 && activeTestCaseIndex >= 0) {
        updateTestCaseStatus(activeTestCaseIndex, '');
    }

    vscode.postMessage({
        type: 'clearResult'
    });
}

// 手动比对当前输出
function manualCompare() {
    const testResult = document.getElementById('testResult');
    const actualOutput = testResult.value;

    if (!actualOutput.trim()) {
        updateCompareResult({
            success: false,
            message: '没有输出结果可供比对'
        });
        return;
    }

    vscode.postMessage({
        type: 'compareOutput',
        actualOutput: actualOutput,
        testCaseIndex: activeTestCaseIndex
    });
}

// 运行所有测试用例
function runAllTestCases() {
    vscode.postMessage({
        type: 'runAllTestCases'
    });
}

// 更新测试用例状态
function updateTestCaseStatus(index, status) {
    const statusElement = document.getElementById(`tabStatus${index}`);
    if (!statusElement) return;

    switch (status) {
        case 'running':
            statusElement.textContent = '🔄';
            statusElement.title = '运行中...';
            break;
        case 'passed':
            statusElement.textContent = '✅';
            statusElement.title = '通过';
            break;
        case 'failed':
            statusElement.textContent = '❌';
            statusElement.title = '失败';
            break;
        case 'error':
            statusElement.textContent = '⚠️';
            statusElement.title = '错误';
            break;
        default:
            statusElement.textContent = '';
            statusElement.title = '';
    }
}

// 重置所有测试用例状态
function resetAllTestCaseStatus() {
    testCases.forEach((_, index) => {
        updateTestCaseStatus(index, '');
    });
}

// 更新比对结果显示
function updateCompareResult(result) {
    const compareResult = document.getElementById('compareResult');
    const compareMessage = document.getElementById('compareMessage');
    const compareDetails = document.getElementById('compareDetails');
    const expectedOutputSection = document.getElementById('expectedOutputSection');
    const expectedOutput = document.getElementById('expectedOutput');

    compareResult.classList.add('show');
    compareMessage.textContent = result.message;

    if (result.success) {
        compareResult.className = 'compare-result show success';
    } else {
        compareResult.className = 'compare-result show failed';
    }

    // 显示详细信息
    if (result.details) {
        // 显示期望输出
        if (result.details.expected) {
            expectedOutput.textContent = result.details.expected;
            expectedOutputSection.classList.add('show');
        }

        // 显示差异信息
        if (result.details.diff) {
            compareDetails.textContent = result.details.diff;
        } else if (!result.success) {
            compareDetails.textContent = `期望输出:\n${result.details.expected}\n\n实际输出:\n${result.details.actual}`;
        } else {
            compareDetails.textContent = '';
        }
    }
}

// 隐藏比对结果
function hideCompareResult() {
    const compareResult = document.getElementById('compareResult');
    const expectedOutputSection = document.getElementById('expectedOutputSection');

    compareResult.classList.remove('show');
    expectedOutputSection.classList.remove('show');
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
        case 'updateCompareResult':
            updateCompareResult(message.result);
            break;
        case 'updateTestCaseStatus':
            updateTestCaseStatus(message.index, message.status);
            break;
        case 'resetAllTestCaseStatus':
            resetAllTestCaseStatus();
            break;
        case 'updateAllTestsSummary':
            // 可以在此处添加汇总显示逻辑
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
