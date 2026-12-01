import { describe, expect, it } from 'vitest';
import { API } from '@energia/contracts';
import { attachmentPath, detectSignature, signatureMatches, validateUpload } from './upload';

const MB = 1024 * 1024;

describe('validação de upload no cliente', () => {
  it('aceita PDF e imagens permitidas dentro do limite', () => {
    expect(validateUpload({ name: 'manual.pdf', type: 'application/pdf', size: 2 * MB })).toEqual({ ok: true, mime: 'application/pdf', kind: 'pdf' });
    expect(validateUpload({ name: 'foto.JPG', type: 'image/jpeg', size: 1000 })).toMatchObject({ ok: true, kind: 'imagem' });
    expect(validateUpload({ name: 'diagrama.webp', type: 'image/webp', size: 10 * MB })).toMatchObject({ ok: true });
  });

  it('recusa tipo não permitido, arquivo vazio e acima de 10 MB', () => {
    expect(validateUpload({ name: 'planilha.xlsx', type: 'application/vnd.ms-excel', size: 10 })).toMatchObject({ ok: false, error: expect.stringMatching(/não permitido/) });
    expect(validateUpload({ name: 'vazio.pdf', type: 'application/pdf', size: 0 })).toMatchObject({ ok: false, error: expect.stringMatching(/vazio/) });
    expect(validateUpload({ name: 'grande.pdf', type: 'application/pdf', size: 10 * MB + 1 })).toMatchObject({ ok: false, error: expect.stringMatching(/10 MB/) });
  });

  it('recusa extensão incompatível e infere tipo pela extensão quando o navegador não informa', () => {
    expect(validateUpload({ name: 'falso.png', type: 'application/pdf', size: 10 })).toMatchObject({ ok: false, error: expect.stringMatching(/extensão/) });
    expect(validateUpload({ name: 'sem-tipo.png', type: '', size: 10 })).toMatchObject({ ok: true, mime: 'image/png' });
    expect(validateUpload({ name: 'script.exe', type: '', size: 10 })).toMatchObject({ ok: false });
  });

  it('detecta assinatura real do conteúdo', () => {
    const pdf = new TextEncoder().encode('%PDF-1.7 ...');
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const webp = new TextEncoder().encode('RIFF\u0000\u0000\u0000\u0000WEBPVP8 ');
    expect(detectSignature(pdf)).toBe('application/pdf');
    expect(detectSignature(png)).toBe('image/png');
    expect(detectSignature(jpg)).toBe('image/jpeg');
    expect(detectSignature(webp)).toBe('image/webp');
    expect(detectSignature(new TextEncoder().encode('MZ executável'))).toBeNull();
    expect(signatureMatches(png, 'application/pdf')).toBe(false);
  });

  it('usa a URL da API do anexo quando for do próprio serviço', () => {
    expect(attachmentPath({ id: 'f1', url: '/api/library/files/f1' }, API.library.file)).toBe('/api/library/files/f1');
    expect(attachmentPath({ id: 'f 2', url: 'https://externo.example/x' }, API.library.file)).toBe('/api/library/files/f%202');
  });
});
