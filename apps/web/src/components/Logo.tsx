import { logoSvg } from '@energia/ui';

/** Logotipo oficial do pacote @energia/ui (SVG estático próprio, sem entrada de usuário). */
export function Logo({ size = 40 }: { size?: number }) {
  return <span style={{ display: 'inline-flex', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: logoSvg(size) }} />;
}
