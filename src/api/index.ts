/**
 * OJ 平台解析器 API
 * 统一导出所有解析器相关的类和接口
 */

// 基础类型和接口
export {
    TestCase,
    ProblemInfo,
    ParseResult,
    OJParser
} from './base';

// 具体平台解析器
export { LuoguParser } from './luogu';
export { CodeforcesParser } from './codeforces';
export { AtCoderParser } from './atcoder';

// 解析器管理器
export { ParserManager, parserManager } from './parserManager';

// 便捷函数
export async function parseOJUrl(url: string) {
    const { parserManager } = await import('./parserManager.js');
    return await parserManager.parseUrl(url);
}

export function getSupportedPlatforms() {
    const { parserManager } = require('./parserManager');
    return parserManager.getSupportedPlatforms();
}

export function getPlatformInfo(url: string) {
    const { parserManager } = require('./parserManager');
    return parserManager.getPlatformInfo(url);
}
