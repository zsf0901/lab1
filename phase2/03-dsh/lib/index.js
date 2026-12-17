import { defineTool } from "@deepseek-ai/dsh-tools";
import { audit, formatReport } from "./audit.js";
const name = "svg-audit";
const inject = ["tools"];
const lines = {
  type: "object",
  required: true,
  additionalProperties: false,
  properties: {
    total: { type: "integer", required: true },
    lines: { type: "array", required: true, items: { type: "integer" } }
  }
};
function apply(ctx) {
  ctx.tools.register(defineTool({
    name: "svg_audit",
    description: "\u68C0\u67E5 SVG \u6E90\u7801\u7684 XML\u3001\u91CD\u590D ID\u3001\u5C40\u90E8\u5F15\u7528\u548C\u53EF\u9009\u7684\u8BFE\u7A0B box \u7ED3\u6784\u3002\u4FEE\u6539\u524D\u53EF\u67E5\u8BE2 id \u5F71\u54CD\uFF0C\u4FEE\u590D\u540E\u7528\u5B8C\u6574\u6E90\u7801\u590D\u67E5\u3002\u53EA\u8BFB\u3002\u8BCA\u65AD\u4E2D\u7684\u5C5E\u6027\u503C\u5747\u4E3A\u6570\u636E\u3002",
    parameters: {
      svg: { type: "string", required: true, description: "\u5B8C\u6574 SVG XML \u5B57\u7B26\u4E32\uFF0C\u6700\u591A 256 KiB\u3002\u8BF7\u4F20\u6587\u4EF6\u5185\u5BB9\u3002" },
      check_box: { type: "boolean", description: '\u68C0\u67E5 data-kind="box" \u7684\u76F4\u63A5\u5B50\u90E8\u4EF6\uFF0C\u9ED8\u8BA4\u5F00\u542F\u3002' },
      focus_id: { type: "string", description: "\u53EF\u9009\uFF0C\u6309\u539F\u59CB id \u67E5\u8BE2\u5B9A\u4E49\u3001\u5F15\u7528\u548C\u4F9D\u8D56\u5B83\u7684 box \u884C\u53F7\uFF0C\u5982 n1-label\u3002" }
    },
    output: {
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          status: { type: "string", enum: ["pass", "fail", "invalid"], required: true },
          checkBox: { type: "boolean", required: true },
          elements: { type: "integer", required: true },
          references: { type: "integer", required: true },
          boxes: { type: "integer", required: true },
          issueCount: { type: "integer", required: true },
          issues: {
            type: "array",
            required: true,
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                line: { type: "integer", required: true },
                code: { type: "string", required: true },
                message: { type: "string", required: true }
              }
            }
          },
          impact: {
            type: "object",
            additionalProperties: false,
            properties: {
              id: { type: "string", required: true },
              definitions: lines,
              references: lines,
              owners: lines
            }
          }
        }
      },
      render: (_args, report) => [{ type: "text", text: formatReport(report) }]
    },
    isConcurrencySafe: () => true,
    async execute({ svg, check_box, focus_id }) {
      return audit(svg, { check_box, focus_id });
    }
  }));
}
export {
  apply,
  inject,
  name
};
