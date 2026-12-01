import type { AuthResponse } from '@energia/contracts';
import { ApiClientError, api } from '../../net/api';
import { Modal, button, el, field, textInput } from './dom';
import { shellState } from './state';

export interface LoginOptions {
  onSuccess: () => void;
  onRegister?: () => void;
}

export interface RegisterOptions {
  onSuccess: () => void;
  onLogin?: () => void;
}

function errorText(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Não foi possível concluir. Tente novamente.';
}

function busy(buttonEl: HTMLButtonElement, on: boolean, label: string) {
  buttonEl.disabled = on;
  buttonEl.textContent = on ? 'Aguarde…' : label;
}

/** Formulário de entrada. Aceita usuário, apelido ou e-mail (contas institucionais). */
export function openLoginModal(root: HTMLElement, opts: LoginOptions): Modal {
  const modal = new Modal(root, {
    title: 'Entrar',
    eyebrow: 'Conta do jogador',
    subtitle: 'Use o usuário e a senha que você cadastrou.',
    className: 'ew-modal--auth',
  });

  const form = el('form', { class: 'ew-form' });
  form.noValidate = true;
  const identifier = textInput({ placeholder: 'seu_usuario', autocomplete: 'username', maxLength: 254, required: true });
  const password = textInput({ type: 'password', placeholder: 'Sua senha', autocomplete: 'current-password', maxLength: 200, required: true });
  const err = el('p', { class: 'ew-form-error', hidden: true });
  const submit = button('Entrar', () => undefined, { class: 'ew-btn--primary ew-btn--block' });
  submit.type = 'submit';

  form.append(field('Usuário', identifier, 'Também funciona com o e-mail de contas antigas.'), field('Senha', password), err);
  if (opts.onRegister) {
    const register = button('Ainda não tenho conta — criar agora', () => {
      modal.close();
      opts.onRegister?.();
    }, { class: 'ew-btn--ghost ew-btn--small ew-btn--block' });
    register.type = 'button';
    form.append(register);
  }
  form.append(submit);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.hidden = true;
    const user = identifier.value.trim();
    if (!user || !password.value) {
      err.textContent = 'Informe usuário e senha.';
      err.hidden = false;
      return;
    }
    busy(submit, true, 'Entrar');
    try {
      const res = await api.login({ identifier: user, password: password.value });
      await shellState.authenticate(res);
      modal.close();
      opts.onSuccess();
    } catch (e) {
      err.textContent = errorText(e);
      err.hidden = false;
      password.select();
    } finally {
      busy(submit, false, 'Entrar');
    }
  });

  modal.body.append(form);
  return modal;
}

/** Cadastro aberto: só usuário e senha. E-mail não é pedido em nenhum momento. */
export function openRegisterModal(root: HTMLElement, opts: RegisterOptions): Modal {
  const modal = new Modal(root, {
    title: 'Criar conta',
    eyebrow: 'Grátis e sem e-mail',
    subtitle: 'Escolha um usuário e uma senha. Depois você cria o personagem e escolhe seu setor.',
    className: 'ew-modal--auth',
  });

  const form = el('form', { class: 'ew-form' });
  form.noValidate = true;
  const username = textInput({ placeholder: 'ex.: joao.silva', autocomplete: 'username', maxLength: 24, required: true });
  const password = textInput({ type: 'password', placeholder: 'Mínimo de 8 caracteres', autocomplete: 'new-password', maxLength: 72, required: true });
  const nickname = textInput({ placeholder: 'Como aparece acima da cabeça', autocomplete: 'nickname', maxLength: 60 });
  const err = el('p', { class: 'ew-form-error', hidden: true });
  const submit = button('Criar conta', () => undefined, { class: 'ew-btn--primary ew-btn--block' });
  submit.type = 'submit';

  form.append(
    field('Usuário', username, '3 a 24 caracteres: letras, números, ponto, hífen ou sublinhado.'),
    field('Senha', password, 'Mínimo de 8 caracteres. Guarde sua senha — não pedimos e-mail.'),
    field('Apelido no mundo (opcional)', nickname, 'Se ficar vazio, usamos o usuário.'),
    err,
  );
  if (opts.onLogin) {
    const login = button('Já tenho conta — entrar', () => {
      modal.close();
      opts.onLogin?.();
    }, { class: 'ew-btn--ghost ew-btn--small ew-btn--block' });
    login.type = 'button';
    form.append(login);
  }
  form.append(submit);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.hidden = true;
    const user = username.value.trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,23}$/.test(user)) {
      err.textContent = 'Usuário inválido: use de 3 a 24 caracteres, começando por letra ou número.';
      err.hidden = false;
      username.focus();
      return;
    }
    if (password.value.length < 8) {
      err.textContent = 'A senha precisa ter ao menos 8 caracteres.';
      err.hidden = false;
      password.focus();
      return;
    }
    busy(submit, true, 'Criar conta');
    try {
      const res: AuthResponse = await api.register({
        username: user,
        password: password.value,
        nickname: nickname.value.trim() || undefined,
      });
      await shellState.authenticate(res);
      modal.close();
      opts.onSuccess();
    } catch (e) {
      err.textContent = errorText(e);
      err.hidden = false;
    } finally {
      busy(submit, false, 'Criar conta');
    }
  });

  modal.body.append(form);
  return modal;
}
