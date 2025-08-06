// VS Code API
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
        statusText.textContent = `已输入 ${inputLength} 个字符 - 按 Ctrl+Enter 运行`;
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
