const DEFAULT_API_URL = 'https://api.green-api.com';

function apiUrls(idInstance) {
  const own = `https://${idInstance.slice(0, 4)}.api.green-api.com`;
  return [own, DEFAULT_API_URL];
}

const field = (id) => document.getElementById(id);
const responseField = field('response');
const buttons = document.querySelectorAll('button');

function showResponse(value) {
  responseField.value = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

function setBusy(busy) {
  buttons.forEach((button) => {
    button.disabled = busy;
  });
}

function getCredentials() {
  const idInstance = field('idInstance').value.trim();
  const apiTokenInstance = field('apiTokenInstance').value.trim();

  if (!idInstance || !apiTokenInstance) {
    throw new Error('Заполните idInstance и ApiTokenInstance');
  }
  if (!/^\d+$/.test(idInstance)) {
    throw new Error('idInstance должен состоять только из цифр');
  }

  return { idInstance, apiTokenInstance };
}

function toChatId(phone) {
  const value = phone.trim();

  if (/@(c|g)\.us$/.test(value)) {
    return value;
  }

  const digits = value.replace(/\D/g, '');
  if (!digits) {
    throw new Error('Укажите номер телефона получателя');
  }

  return `${digits}@c.us`;
}

function fileNameFromUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Укажите корректную ссылку на файл');
  }

  const name = decodeURIComponent(parsed.pathname.split('/').pop() || '');
  return name || 'file';
}

async function callApi(method, body) {
  const { idInstance, apiTokenInstance } = getCredentials();
  const path = `/waInstance${idInstance}/${method}/${apiTokenInstance}`;

  const options = body
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    : { method: 'GET' };

  const [ownUrl, defaultUrl] = apiUrls(idInstance);

  let response;
  try {
    response = await fetch(ownUrl + path, options);
  } catch {
    response = await fetch(defaultUrl + path, options);
  }

  const text = await response.text();

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  if (!response.ok) {
    return {
      error: `HTTP ${response.status} ${response.statusText}`.trim(),
      response: data || null,
    };
  }

  return data;
}

async function run(action) {
  setBusy(true);
  showResponse('Выполняется запрос...');

  try {
    showResponse(await action());
  } catch (error) {
    const message = error instanceof TypeError
      ? 'Не удалось выполнить запрос. Проверьте подключение к сети и параметры инстанса'
      : error.message;
    showResponse({ error: message });
  } finally {
    setBusy(false);
  }
}

field('getSettings').addEventListener('click', () => {
  run(() => callApi('getSettings'));
});

field('getStateInstance').addEventListener('click', () => {
  run(() => callApi('getStateInstance'));
});

field('sendMessage').addEventListener('click', () => {
  run(() => {
    const chatId = toChatId(field('messagePhone').value);
    const message = field('messageText').value;

    if (!message.trim()) {
      throw new Error('Введите текст сообщения');
    }

    return callApi('sendMessage', { chatId, message });
  });
});

field('sendFileByUrl').addEventListener('click', () => {
  run(() => {
    const chatId = toChatId(field('filePhone').value);
    const urlFile = field('fileUrl').value.trim();
    const fileName = fileNameFromUrl(urlFile);

    return callApi('sendFileByUrl', { chatId, urlFile, fileName });
  });
});
