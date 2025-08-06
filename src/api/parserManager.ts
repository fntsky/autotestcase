import { OJParser, ParseResult } from './base';
import { LuoguParser } from './luogu';
import { CodeforcesParser } from './codeforces';
import { AtCoderParser } from './atcoder';

/**
 * 解析器管理器
 * 统一管理所有OJ平台的解析器
 */
export class ParserManager {
    private parsers: OJParser[] = [];

    constructor() {
        // 注册所有解析器
        this.registerParser(new LuoguParser());
        this.registerParser(new CodeforcesParser());
        this.registerParser(new AtCoderParser());
    }

    /**
     * 注册解析器
     */
    registerParser(parser: OJParser): void {
        this.parsers.push(parser);
    }

    /**
     * 获取支持的平台列表
     */
    getSupportedPlatforms(): string[] {
        return this.parsers.map(parser => parser.platformName);
    }

    /**
     * 根据URL查找对应的解析器
     */
    findParser(url: string): OJParser | null {
        return this.parsers.find(parser => parser.canHandle(url)) || null;
    }

    /**
     * 解析题目URL
     */
    async parseUrl(url: string): Promise<ParseResult> {
        // 验证URL格式
        if (!this.isValidUrl(url)) {
            return {
                success: false,
                error: '无效的URL格式'
            };
        }

        // 查找对应的解析器
        const parser = this.findParser(url);
        if (!parser) {
            return {
                success: false,
                error: `不支持的平台，当前支持: ${this.getSupportedPlatforms().join(', ')}`
            };
        }

        // 执行解析
        try {
            const result = await parser.parse(url);
            return result;
        } catch (error) {
            return {
                success: false,
                error: `解析失败: ${error}`
            };
        }
    }

    /**
     * 验证URL格式
     */
    private isValidUrl(url: string): boolean {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 获取URL的平台信息
     */
    getPlatformInfo(url: string): { platform: string; supported: boolean } {
        const parser = this.findParser(url);
        if (parser) {
            return {
                platform: parser.platformName,
                supported: true
            };
        }

        // 尝试从URL推断平台
        const hostname = new URL(url).hostname.toLowerCase();
        let platform = '未知平台';

        if (hostname.includes('luogu')) {
            platform = '洛谷';
        } else if (hostname.includes('codeforces')) {
            platform = 'Codeforces';
        } else if (hostname.includes('atcoder')) {
            platform = 'AtCoder';
        } else if (hostname.includes('hdu')) {
            platform = 'HDU OJ';
        } else if (hostname.includes('poj')) {
            platform = 'POJ';
        }

        return {
            platform,
            supported: false
        };
    }

    /**
     * 批量解析多个URL
     */
    async parseMultipleUrls(urls: string[]): Promise<ParseResult[]> {
        const promises = urls.map(url => this.parseUrl(url));
        return await Promise.all(promises);
    }
}

// 导出单例实例
export const parserManager = new ParserManager();
