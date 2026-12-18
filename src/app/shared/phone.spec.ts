import { formatPhone, isValidBrazilianPhone, normalizePhone, telLink, whatsappLink } from './phone';

describe('phone', () => {
  it('normaliza celular com máscara adicionando o código do país', () => {
    expect(normalizePhone('(47) 99999-9999')).toBe('5547999999999');
    expect(normalizePhone('47 3333-4444')).toBe('554733334444');
  });

  it('mantém número que já vem com código do país', () => {
    expect(normalizePhone('+55 47 99999-9999')).toBe('5547999999999');
    expect(normalizePhone('554733334444')).toBe('554733334444');
  });

  it('retorna null para valores inválidos ou vazios', () => {
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone('99999-9999')).toBeNull();
    expect(normalizePhone('12345678901234')).toBeNull();
    // 12 dígitos sem começar com 55 não é telefone BR com país
    expect(normalizePhone('114799999999')).toBeNull();
  });

  it('valida faixa de 10 a 13 dígitos após limpar', () => {
    expect(isValidBrazilianPhone('(47) 99999-9999')).toBe(true);
    expect(isValidBrazilianPhone('47 3333-4444')).toBe(true);
    expect(isValidBrazilianPhone('+55 47 99999-9999')).toBe(true);
    expect(isValidBrazilianPhone('9999')).toBe(false);
    expect(isValidBrazilianPhone('')).toBe(false);
  });

  it('monta link do WhatsApp com mensagem codificada', () => {
    expect(whatsappLink('(47) 99999-9999')).toBe('https://wa.me/5547999999999');
    expect(whatsappLink('47999999999', 'Olá! Seu pedido na Confitto está pronto.')).toBe(
      'https://wa.me/5547999999999?text=Ol%C3%A1!%20Seu%20pedido%20na%20Confitto%20est%C3%A1%20pronto.',
    );
    expect(whatsappLink(null)).toBeNull();
    expect(whatsappLink('123')).toBeNull();
  });

  it('monta link tel: normalizado', () => {
    expect(telLink('(47) 99999-9999')).toBe('tel:+5547999999999');
    expect(telLink(undefined)).toBeNull();
  });

  it('formata para exibição', () => {
    expect(formatPhone('5547999999999')).toBe('(47) 99999-9999');
    expect(formatPhone('4733334444')).toBe('(47) 3333-4444');
    expect(formatPhone(null)).toBe('');
    expect(formatPhone('  ramal 12 ')).toBe('ramal 12');
  });
});
