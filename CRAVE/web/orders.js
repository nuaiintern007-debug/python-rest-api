(() => {
  const byId = id => document.getElementById(id);
  const notice = byId('notice');
  let busy = false;

  // Send JSON to the Python server and display the response for the demo.
  async function api(method, path, body) {
    const options = {method};
    if (body) {
      options.headers = {'Content-Type': 'application/json'};
      options.body = JSON.stringify(body);
    }
    const response = await fetch(path, options);
    const data = await response.json();
    const log = byId('activity');
    const request = method + ' ' + path + ' ' + (options.body || '');
    log.textContent = (request + ' → ' + response.status + '\n' +
      JSON.stringify(data, null, 2) + '\n\n' + log.textContent).slice(0, 16000);
    log.scrollTop = 0;
    if (!response.ok) throw Error(typeof data.detail === 'string' ? data.detail : 'Invalid request.');
    return data;
  }

  // The browser calls FastAPI. Python makes the second request to Ollama.
  byId('ask-form').onsubmit = async event => {
    event.preventDefault();
    const prompt = byId('prompt').value.trim();
    const output = byId('answer');
    const send = byId('send');
    if (!prompt) {
      output.textContent = 'Enter a question first.';
      return;
    }
    if (send.disabled) return;
    send.disabled = true;
    byId('prompt').readOnly = true;
    output.textContent = 'Waiting for Ollama… The first answer can take a moment.';
    try {
      const result = await api('POST', '/ask', {prompt});
      output.textContent = result.answer;
    } catch (error) {
      output.textContent = error instanceof TypeError ? 'Check the FastAPI server.' : error.message;
    } finally {
      send.disabled = false;
      byId('prompt').readOnly = false;
    }
  };

  async function run(action) {
    if (busy) return;
    busy = true;
    try {
      await action();
    } catch (error) {
      notice.textContent = error instanceof TypeError ? 'Check the Python server and reload.' : error.message;
      notice.scrollIntoView({block:'center'});
    } finally {
      busy = false;
    }
  }

  function element(tag, text, className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  function button(text, label, action) {
    const node = element('button', text);
    node.setAttribute('aria-label', label);
    node.onclick = () => run(action);
    return node;
  }

  function showMenu(menu) {
    const cards = document.querySelectorAll('.menu-card');
    menu.forEach(item => {
      const card = cards[item.id - 1];
      card.querySelector('h3').textContent = item.name;
      const bar = element('div', '', 'buy');
      const add = button('Add to cart +', 'Add ' + item.name, async () => {
        showCart(await api('POST', '/cart', {id:item.id, quantity:1}));
        byId('bag').scrollIntoView();
      });
      add.className = 'button';
      bar.append(element('strong', '₹' + item.price), add);
      card.append(bar);
    });
  }

  function showCart(cart) {
    const items = byId('items');
    items.replaceChildren();
    byId('count').textContent = cart.items.reduce((sum, i) => sum + i.quantity, 0);
    byId('total').textContent = 'Total ₹' + cart.total;
    byId('checkout').disabled = !cart.items.length;
    notice.textContent = cart.items.length ? 'Demo only · No payment required.' : 'Your cart is empty.';
    for (const item of cart.items) {
      const path = '/cart/' + item.id;
      const line = element('div', '', 'line');
      const change = async quantity => showCart(await api('PUT', path, {quantity}));
      const minus = button('−', 'Decrease ' + item.name, () => change(item.quantity - 1));
      const plus = button('+', 'Increase ' + item.name, () => change(item.quantity + 1));
      minus.disabled = item.quantity === 1;
      plus.disabled = item.quantity === 99;
      line.append(element('strong', item.name), minus, element('span', item.quantity), plus,
        element('b', '₹' + item.price * item.quantity),
        button('Remove', 'Remove ' + item.name, async () => showCart(await api('DELETE', path))));
      items.append(line);
    }
  }

  async function showHistory() {
    const orders = await api('GET', '/orders');
    const receipts = byId('receipts');
    receipts.textContent = orders.length ? '' : 'No orders yet.';
    for (const order of orders) {
      const lines = order.items.map(item => item.quantity + ' × ' + item.name).join(', ');
      receipts.append(element('p', '#' + order.id + ' · ' + lines + ' · ₹' + order.total));
    }
  }

  byId('checkout').onclick = () => run(async () => {
    const order = await api('POST', '/orders');
    showCart({items:[], total:0});
    notice.textContent = 'Demo order #' + order.id + ' saved locally · ₹' + order.total;
    byId('history').open = true;
    try { await showHistory(); }
    catch { byId('receipts').textContent = 'Reload to see saved orders.'; }
  });

  run(async () => {
    showMenu(await api('GET', '/menu'));
    showCart(await api('GET', '/cart'));
    await showHistory();
  });
})();
