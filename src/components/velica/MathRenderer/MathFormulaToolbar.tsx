import { SystemTooltip } from "../SystemTooltip";
import { useI18n } from "../../../i18n/I18n";
import React, { useState } from 'react';
import { Button,  Space, Card, Typography, Modal } from 'antd';
import { Binary, HelpCircle, Sparkles, BookOpen } from 'lucide-react';
import { MathRenderer } from './MathRenderer';

const { Text } = Typography;

interface MathFormulaToolbarProps {
  onInsert: (snippet: string) => void;
}

interface MathSnippet {
  label: string;
  tooltip: string;
  latex: string;
  preview: string;
}

const getCommonSnippets = (translateUI: (text: string) => string): MathSnippet[] => [
  { label: translateUI('Phân số'), tooltip: translateUI('Phân số \\frac{a}{b}'), latex: '$\\frac{a}{b}$', preview: '\\frac{a}{b}' },
  { label: translateUI('Căn bậc 2'), tooltip: translateUI('Căn bậc hai \\sqrt{x}'), latex: '$\\sqrt{x}$', preview: '\\sqrt{x}' },
  { label: translateUI('Căn bậc n'), tooltip: translateUI('Căn bậc n \\sqrt[n]{x}'), latex: '$\\sqrt[n]{x}$', preview: '\\sqrt[n]{x}' },
  { label: translateUI('Số mũ'), tooltip: translateUI('Số mũ x^{2}'), latex: '$x^{2}$', preview: 'x^{2}' },
  { label: translateUI('Chỉ số dưới'), tooltip: translateUI('Chỉ số dưới x_{i}'), latex: '$x_{i}$', preview: 'x_{i}' },
  { label: translateUI('Tổng ∑'), tooltip: translateUI('Tổng Sigma \\sum_{i=1}^{n}'), latex: '$\\sum_{i=1}^{n} x_i$', preview: '\\sum_{i=1}^{n} x_i' },
  { label: translateUI('Tích phân ∫'), tooltip: translateUI('Tích phân xác định \\int_{a}^{b}'), latex: '$\\int_{a}^{b} f(x)dx$', preview: '\\int_{a}^{b} f(x)dx' },
  { label: translateUI('Giới hạn lim'), tooltip: translateUI('Giới hạn \\lim_{x \\to 0}'), latex: '$\\lim_{x \\to 0} f(x)$', preview: '\\lim_{x \\to 0} f(x)' },
  { label: translateUI('Ma trận'), tooltip: translateUI('Ma trận 2x2'), latex: '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$', preview: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { label: translateUI('Hệ PT'), tooltip: translateUI('Hệ phương trình nhiều dòng'), latex: '$$\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}$$', preview: '\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}' },
  { label: 'Vector', tooltip: translateUI('Vector \\vec{v}'), latex: '$\\vec{v}$', preview: '\\vec{v}' },
  { label: '±', tooltip: translateUI('Cộng trừ \\pm'), latex: '$\\pm$', preview: '\\pm' },
  { label: '≤ / ≥', tooltip: translateUI('Bé hơn hoặc bằng / Lớn hơn hoặc bằng'), latex: '$x \\le y \\quad a \\ge b$', preview: 'x \\le y, a \\ge b' },
  { label: '≠', tooltip: translateUI('Khác nhau \\neq'), latex: '$a \\neq b$', preview: 'a \\neq b' },
  { label: '∞', tooltip: translateUI('Vô cực \\infty'), latex: '$\\infty$', preview: '\\infty' },
  { label: 'α, β, θ', tooltip: translateUI('Ký tự Hy Lạp \\alpha, \\beta, \\theta, \\pi'), latex: '$\\alpha, \\beta, \\theta, \\pi$', preview: '\\alpha, \\beta, \\theta, \\pi' },
  { label: translateUI('Δ (Delta)'), tooltip: translateUI('Biệt thức Delta \\Delta = b^2 - 4ac'), latex: '$\\Delta = b^2 - 4ac$', preview: '\\Delta = b^2 - 4ac' },
  { label: translateUI('Xác suất P(A)'), tooltip: translateUI('Công thức xác suất có điều kiện'), latex: '$P(A|B) = \\frac{P(A \\cap B)}{P(B)}$', preview: 'P(A|B) = \\frac{P(A \\cap B)}{P(B)}' },
];

export const MathFormulaToolbar: React.FC<MathFormulaToolbarProps> = ({ onInsert }) => {
  const { t: translateUI } = useI18n();
  const [isExpanded, setIsExpanded] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const commonSnippets = getCommonSnippets(translateUI);

  return (
    <div className="velica-math-toolbar bg-light p-2 rounded-2 border mb-2">
      <div className="d-flex items-center justify-between flex-wrap gap-2">
        <div
          className="d-flex items-center gap-2 cursor-pointer select-none"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <Binary size={14} className="text-brand-color" />
          <Text strong className="text-xs text-primary-color m-0">
            {translateUI("Ký hiệu & Công thức LaTeX")}
          </Text>
          <span className="text-2xs text-brand-color bg-white border border-brand-subtle px-1.5 py-0.5 rounded font-mono font-medium shadow-2xs hover:bg-slate-50 transition-colors">
            {isExpanded ? translateUI("Ẩn bớt ▲") : translateUI("Chèn nhanh phím tắt ▼")}
          </span>
        </div>
        <Button
          type="link"
          size="small"
          onClick={() => setGuideModalOpen(true)}
          className="p-0 text-xs text-brand-color"
        >
          {translateUI('Hướng dẫn cú pháp LaTeX')}
        </Button>
      </div>

      {isExpanded && (
        <div className="mt-2 pt-2 border-top">
          <div className="d-flex flex-wrap gap-1">
            {commonSnippets.map((snippet, idx) => (
              <SystemTooltip
                key={idx}
                title={
                  <div className="text-center p-1">
                    <div className="mb-1">{snippet.tooltip}</div>
                    <div className="bg-white text-dark p-1 rounded-1">
                      <MathRenderer math={snippet.preview} displayMode={false} />
                    </div>
                  </div>
                }
              >
                <Button
                  size="small"
                  className="text-xs px-2 py-0 h-auto"
                  style={{ minHeight: '26px' }}
                  onClick={() => onInsert(snippet.latex)}
                >
                  {snippet.label}
                </Button>
              </SystemTooltip>
            ))}
          </div>

          <div className="text-muted-color text-xs mt-1.5 font-sans" style={{ fontSize: '11px' }}>
            {translateUI("* Mẹo: Kẹp công thức giữa dấu")} <code className="text-brand-color">$...$</code> {translateUI("cho công thức trên cùng dòng, hoặc")} <code className="text-brand-color">$$...$$</code> {translateUI("để căn giữa khối.")}
          </div>
        </div>
      )}

      {/* Guide Modal */}
      <Modal
        title={
          <div className="d-flex items-center gap-2">
            <BookOpen size={18} className="text-brand-color" />
            <span>{translateUI("Cẩm nang Cú pháp Công thức Toán học & Khoa học (KaTeX)")}</span>
          </div>
        }
        open={guideModalOpen}
        onOk={() => setGuideModalOpen(false)}
        onCancel={() => setGuideModalOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setGuideModalOpen(false)}>{translateUI("Đã hiểu")}</Button>,
        ]}
        width={720}
      >
        <div className="d-flex flex-col gap-3 py-2">
          <Card size="small" title={translateUI("1. Quy tắc chèn công thức")} className="bg-light">
            <ul className="mb-0 pl-3 text-xs d-flex flex-col gap-1.5">
              <li>
                <strong>{translateUI("Công thức nội dòng (Inline):")}</strong> {translateUI("Đặt giữa cặp dấu")} <code>{translateUI("$công_thức$")}</code>{translateUI(". Ví dụ:")}{' '}
                <code>$f(x) = x^2 + 1$</code> {translateUI("→ hiển thị")} <MathRenderer content="$f(x) = x^2 + 1$" />.
              </li>
              <li>
                <strong>{translateUI("Công thức khối (Display / Block):")}</strong> {translateUI("Đặt giữa cặp dấu")} <code>{translateUI("$$công_thức$$")}</code>{translateUI(". Ví dụ:")}{' '}
                <code>$$E = mc^2$$</code> {translateUI("→ căn giữa nổi bật trên một dòng riêng.")}
              </li>
            </ul>
          </Card>

          <Card size="small" title={translateUI("2. Các biểu thức thường dùng trong Đề thi")}>
            <div className="velica-native-table-scroll">
              <table className="velica-native-table velica-reference-table" aria-label={translateUI("Ví dụ cú pháp công thức")}>
                <thead>
                  <tr>
                    <th scope="col" className="velica-row-number">{translateUI("STT")}</th>
                    <th scope="col">{translateUI("Loại biểu thức")}</th>
                    <th scope="col">{translateUI("Cú pháp nhập")}</th>
                    <th scope="col">{translateUI("Kết quả hiển thị")}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="velica-row-number">1</td>
                    <td>{translateUI("Phân số")}</td>
                    <td><code>\frac{'{'}{translateUI("tử")}{'}'}{'{'}{translateUI("mẫu")}{'}'}</code></td>
                    <td><MathRenderer math="\frac{a+b}{c-d}" /></td>
                  </tr>
                  <tr>
                    <td className="velica-row-number">2</td>
                    <td>{translateUI("Căn bậc hai, căn bậc n")}</td>
                    <td><code>\sqrt{'{'}x{'}'}, \sqrt[3]{'{'}8{'}'}</code></td>
                    <td><MathRenderer math="\sqrt{x^2+1}, \sqrt[3]{8} = 2" /></td>
                  </tr>
                  <tr>
                    <td className="velica-row-number">3</td>
                    <td>{translateUI("Số mũ & Chỉ số")}</td>
                    <td><code>x^{'{'}2{'}'}, a_{'{'}i,j{'}'}</code></td>
                    <td><MathRenderer math="x^2 + y^2 = r^2, a_{i,j}" /></td>
                  </tr>
                  <tr>
                    <td className="velica-row-number">4</td>
                    <td>{translateUI("Tổng & Tích phân")}</td>
                    <td><code>\sum_{'{'}i=1{'}'}^{'{'}n{'}'} x_i, \int_0^1 x dx</code></td>
                    <td><MathRenderer math="\sum_{i=1}^n x_i, \int_0^1 x dx = \frac{1}{2}" /></td>
                  </tr>
                  <tr>
                    <td className="velica-row-number">5</td>
                    <td>{translateUI("Nghiệm phương trình bậc 2")}</td>
                    <td><code>x = \frac{'{'}-b \pm \sqrt{'{'}b^2 - 4ac{'}'}{'}'}{'{'}2a{'}'}</code></td>
                    <td><MathRenderer math="x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}" /></td>
                  </tr>
                  <tr>
                    <td className="velica-row-number">6</td>
                    <td>{translateUI("Ký tự Hy Lạp")}</td>
                    <td><code>\alpha, \beta, \gamma, \Delta, \pi, \lambda, \sigma</code></td>
                    <td><MathRenderer math="\alpha, \beta, \gamma, \Delta, \pi, \lambda, \sigma" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </Modal>
    </div>
  );
};
