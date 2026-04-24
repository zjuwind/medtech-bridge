#!/usr/bin/env node

/**
 * 微信公众号 MCP 服务器
 *
 * 功能：
 * - 发布文章
 * - 获取用户列表
 * - 接收/回复用户消息
 * - 用户标签管理
 * - 数据统计
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const WECHAT_API_BASE = 'https://api.weixin.qq.com/cgi-bin';

class WeChatMPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'wechat-mp-server',
        version: '0.1.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.accessToken = null;
    this.tokenExpireTime = 0;

    this.setupToolHandlers();

    // 错误处理
    this.server.onerror = (error) => console.error('[MCP Error]', error);
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  /**
   * 获取access_token
   */
  async getAccessToken() {
    const now = Date.now();

    // Token有效期内直接返回
    if (this.accessToken && now < this.tokenExpireTime) {
      return this.accessToken;
    }

    try {
      const response = await axios.get(`${WECHAT_API_BASE}/token`, {
        params: {
          grant_type: 'client_credential',
          appid: process.env.WECHAT_APP_ID,
          secret: process.env.WECHAT_APP_SECRET,
        },
      });

      if (response.data.access_token) {
        this.accessToken = response.data.access_token;
        // 提前5分钟过期
        this.tokenExpireTime = now + (response.data.expires_in - 300) * 1000;
        return this.accessToken;
      } else {
        throw new Error(`获取access_token失败: ${JSON.stringify(response.data)}`);
      }
    } catch (error) {
      throw new Error(`获取access_token异常: ${error.message}`);
    }
  }

  /**
   * 发布文章
   */
  async publishArticle({ title, content, author, digest, coverUrl, showCoverPic = 1 }) {
    const token = await this.getAccessToken();

    // 1. 上传图文素材
    const materialResponse = await axios.post(
      `${WECHAT_API_BASE}/material/add_news?access_token=${token}`,
      {
        articles: [
          {
            title,
            author,
            digest,
            content,
            content_source_url: '',
            thumb_media_id: coverUrl, // 需要先上传封面图获取media_id
            show_cover_pic: showCoverPic,
            need_open_comment: 1,
            only_fans_can_comment: 0,
          },
        ],
      }
    );

    if (materialResponse.data.errcode) {
      throw new Error(`上传素材失败: ${materialResponse.data.errmsg}`);
    }

    const mediaId = materialResponse.data.media_id;

    // 2. 群发图文消息
    const sendResponse = await axios.post(
      `${WECHAT_API_BASE}/message/mass/sendall?access_token=${token}`,
      {
        filter: {
          is_to_all: true,
        },
        mpnews: {
          media_id: mediaId,
        },
        msgtype: 'mpnews',
        send_ignore_reprint: 0,
      }
    );

    if (sendResponse.data.errcode && sendResponse.data.errcode !== 0) {
      throw new Error(`发送失败: ${sendResponse.data.errmsg}`);
    }

    return {
      success: true,
      media_id: mediaId,
      msg_id: sendResponse.data.msg_id,
      msg_data_id: sendResponse.data.msg_data_id,
    };
  }

  /**
   * 获取用户列表
   */
  async getUserList({ nextOpenId = '' } = {}) {
    const token = await this.getAccessToken();

    const response = await axios.get(`${WECHAT_API_BASE}/user/get`, {
      params: {
        access_token: token,
        next_openid: nextOpenId,
      },
    });

    if (response.data.errcode) {
      throw new Error(`获取用户列表失败: ${response.data.errmsg}`);
    }

    return {
      total: response.data.total,
      count: response.data.count,
      data: response.data.data,
      next_openid: response.data.next_openid,
    };
  }

  /**
   * 获取用户信息
   */
  async getUserInfo({ openId }) {
    const token = await this.getAccessToken();

    const response = await axios.get(`${WECHAT_API_BASE}/user/info`, {
      params: {
        access_token: token,
        openid: openId,
        lang: 'zh_CN',
      },
    });

    if (response.data.errcode) {
      throw new Error(`获取用户信息失败: ${response.data.errmsg}`);
    }

    return response.data;
  }

  /**
   * 发送客服消息
   */
  async sendMessage({ openId, msgType, content }) {
    const token = await this.getAccessToken();

    const message = {
      touser: openId,
      msgtype: msgType,
    };

    if (msgType === 'text') {
      message.text = { content };
    }

    const response = await axios.post(
      `${WECHAT_API_BASE}/message/custom/send?access_token=${token}`,
      message
    );

    if (response.data.errcode && response.data.errcode !== 0) {
      throw new Error(`发送消息失败: ${response.data.errmsg}`);
    }

    return { success: true };
  }

  /**
   * 创建用户标签
   */
  async createTag({ name }) {
    const token = await this.getAccessToken();

    const response = await axios.post(
      `${WECHAT_API_BASE}/tags/create?access_token=${token}`,
      {
        tag: { name },
      }
    );

    if (response.data.errcode) {
      throw new Error(`创建标签失败: ${response.data.errmsg}`);
    }

    return response.data.tag;
  }

  /**
   * 为用户打标签
   */
  async tagUsers({ tagId, openIdList }) {
    const token = await this.getAccessToken();

    const response = await axios.post(
      `${WECHAT_API_BASE}/tags/members/batchtagging?access_token=${token}`,
      {
        openid_list: openIdList,
        tagid: tagId,
      }
    );

    if (response.data.errcode && response.data.errcode !== 0) {
      throw new Error(`打标签失败: ${response.data.errmsg}`);
    }

    return { success: true };
  }

  /**
   * 获取文章统计数据
   */
  async getArticleStats({ beginDate, endDate }) {
    const token = await this.getAccessToken();

    const response = await axios.post(
      `${WECHAT_API_BASE}/datacube/getarticlesummary?access_token=${token}`,
      {
        begin_date: beginDate,
        end_date: endDate,
      }
    );

    if (response.data.errcode) {
      throw new Error(`获取统计数据失败: ${response.data.errmsg}`);
    }

    return response.data.list;
  }

  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'wechat_publish_article',
          description: '发布微信公众号文章',
          inputSchema: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: '文章标题',
              },
              content: {
                type: 'string',
                description: '文章内容（HTML格式）',
              },
              author: {
                type: 'string',
                description: '作者',
              },
              digest: {
                type: 'string',
                description: '文章摘要',
              },
              coverUrl: {
                type: 'string',
                description: '封面图片media_id',
              },
            },
            required: ['title', 'content'],
          },
        },
        {
          name: 'wechat_get_users',
          description: '获取公众号用户列表',
          inputSchema: {
            type: 'object',
            properties: {
              nextOpenId: {
                type: 'string',
                description: '分页起始OpenID',
              },
            },
          },
        },
        {
          name: 'wechat_get_user_info',
          description: '获取用户详细信息',
          inputSchema: {
            type: 'object',
            properties: {
              openId: {
                type: 'string',
                description: '用户OpenID',
              },
            },
            required: ['openId'],
          },
        },
        {
          name: 'wechat_send_message',
          description: '发送客服消息给用户',
          inputSchema: {
            type: 'object',
            properties: {
              openId: {
                type: 'string',
                description: '用户OpenID',
              },
              msgType: {
                type: 'string',
                description: '消息类型（text/image/news）',
                enum: ['text', 'image', 'news'],
              },
              content: {
                type: 'string',
                description: '消息内容',
              },
            },
            required: ['openId', 'msgType', 'content'],
          },
        },
        {
          name: 'wechat_create_tag',
          description: '创建用户标签',
          inputSchema: {
            type: 'object',
            properties: {
              name: {
                type: 'string',
                description: '标签名称',
              },
            },
            required: ['name'],
          },
        },
        {
          name: 'wechat_tag_users',
          description: '为用户打标签',
          inputSchema: {
            type: 'object',
            properties: {
              tagId: {
                type: 'number',
                description: '标签ID',
              },
              openIdList: {
                type: 'array',
                items: { type: 'string' },
                description: '用户OpenID列表',
              },
            },
            required: ['tagId', 'openIdList'],
          },
        },
        {
          name: 'wechat_get_article_stats',
          description: '获取文章统计数据',
          inputSchema: {
            type: 'object',
            properties: {
              beginDate: {
                type: 'string',
                description: '开始日期（YYYY-MM-DD）',
              },
              endDate: {
                type: 'string',
                description: '结束日期（YYYY-MM-DD）',
              },
            },
            required: ['beginDate', 'endDate'],
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const { name, arguments: args } = request.params;

        switch (name) {
          case 'wechat_publish_article':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.publishArticle(args), null, 2),
                },
              ],
            };

          case 'wechat_get_users':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.getUserList(args), null, 2),
                },
              ],
            };

          case 'wechat_get_user_info':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.getUserInfo(args), null, 2),
                },
              ],
            };

          case 'wechat_send_message':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.sendMessage(args), null, 2),
                },
              ],
            };

          case 'wechat_create_tag':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.createTag(args), null, 2),
                },
              ],
            };

          case 'wechat_tag_users':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.tagUsers(args), null, 2),
                },
              ],
            };

          case 'wechat_get_article_stats':
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(await this.getArticleStats(args), null, 2),
                },
              ],
            };

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('微信公众号 MCP 服务器已启动');
  }
}

const server = new WeChatMPServer();
server.run().catch(console.error);
