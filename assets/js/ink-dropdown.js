/* 水墨风自定义下拉框：包装已有原生 select，保留 value / change 契约
 *  - 原生 select 视觉隐藏，仅作数据源；业务代码继续用 getElementById(...).value 与 change 监听
 *  - 自定义 DOM 为 button + ul/li，悬停/选中带水墨晕染过渡，展开/收起带轻微 Q 弹
 *  - 纯前端，无第三方依赖
 */
(function (global) {
  'use strict';

  var AUTO_VALUE = '__auto__';
  var instances = {};

  function byId(id) { return document.getElementById(id); }

  function makeChangeEvent() {
    try { return new Event('change', { bubbles: true }); }
    catch (err) {
      var evt = document.createEvent('HTMLEvents');
      evt.initEvent('change', true, false);
      return evt;
    }
  }

  function InkDropdown(selectEl) {
    this.select = selectEl;
    this.root = null;
    this.trigger = null;
    this.menu = null;
    this.valueText = null;
    this.open = false;
    this.build();
  }

  InkDropdown.prototype.build = function () {
    var self = this;
    var select = this.select;
    if (!select || !select.parentNode) return;

    // 原生 select 只做数据源，视觉上让位给水墨自定义层
    if (select.classList) select.classList.add('ink-native-select');
    select.setAttribute('tabindex', '-1');
    select.setAttribute('aria-hidden', 'true');

    var root = document.createElement('div');
    root.className = 'ink-dd';
    root.setAttribute('data-dropdown-for', select.id || '');

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'ink-dd-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    var valueText = document.createElement('span');
    valueText.className = 'ink-dd-value';

    var arrow = document.createElement('span');
    arrow.className = 'ink-dd-arrow';
    arrow.setAttribute('aria-hidden', 'true');

    trigger.appendChild(valueText);
    trigger.appendChild(arrow);

    var menu = document.createElement('ul');
    menu.className = 'ink-dd-menu';
    menu.setAttribute('role', 'listbox');

    root.appendChild(trigger);
    root.appendChild(menu);
    select.parentNode.insertBefore(root, select.nextSibling);

    this.root = root;
    this.trigger = trigger;
    this.menu = menu;
    this.valueText = valueText;

    trigger.addEventListener('click', function (e) {
      if (e.stopPropagation) e.stopPropagation();
      self.toggle();
    });

    trigger.addEventListener('keydown', function (e) {
      var key = e.key || '';
      if (key === 'ArrowDown' || e.keyCode === 40) {
        if (e.preventDefault) e.preventDefault();
        if (!self.open) self.show(); else self.moveFocus(1);
      } else if (key === 'ArrowUp' || e.keyCode === 38) {
        if (e.preventDefault) e.preventDefault();
        if (!self.open) self.show(); else self.moveFocus(-1);
      } else if (key === 'Escape' || e.keyCode === 27) {
        self.hide();
        if (self.trigger && self.trigger.focus) self.trigger.focus();
      }
    });

    // 业务代码直接改 select.value 时，自定义显示同步跟随（不再派发 change，避免回环）
    select.addEventListener('change', function () { self.syncFromSelect(); });

    this.renderOptions();
    this.syncFromSelect();
  };

  InkDropdown.prototype.renderOptions = function () {
    var self = this;
    if (!this.menu || !this.select) return;
    this.menu.innerHTML = '';
    var opts = this.select.options || [];
    for (var i = 0; i < opts.length; i++) {
      (function (opt) {
        var li = document.createElement('li');
        li.className = 'ink-dd-option';
        li.setAttribute('role', 'option');
        li.setAttribute('data-value', opt.value);
        li.textContent = opt.text || opt.textContent || '';
        if (opt.selected) {
          if (li.classList) li.classList.add('is-selected');
          else li.className += ' is-selected';
        }
        if (li.setAttribute) li.setAttribute('tabindex', '0');
        li.addEventListener('click', function (e) {
          if (e.stopPropagation) e.stopPropagation();
          self.selectOption(opt.value, true);
        });
        li.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.keyCode === 13) {
            if (e.preventDefault) e.preventDefault();
            self.selectOption(opt.value, true);
            if (self.trigger && self.trigger.focus) self.trigger.focus();
          }
        });
        self.menu.appendChild(li);
      })(opts[i]);
    }
  };

  InkDropdown.prototype.syncFromSelect = function () {
    if (!this.select || !this.valueText || !this.menu) return;
    var opts = this.select.options || [];
    var label = '';
    for (var i = 0; i < opts.length; i++) {
      if (opts[i].value === this.select.value) {
        label = opts[i].text || opts[i].textContent || '';
        break;
      }
    }
    this.valueText.textContent = label;

    var lis = this.menu.querySelectorAll ? this.menu.querySelectorAll('.ink-dd-option') : [];
    for (var j = 0; j < lis.length; j++) {
      var isSelected = lis[j].getAttribute('data-value') === this.select.value;
      if (lis[j].classList) {
        if (isSelected) lis[j].classList.add('is-selected');
        else lis[j].classList.remove('is-selected');
      } else {
        lis[j].className = isSelected ? 'ink-dd-option is-selected' : 'ink-dd-option';
      }
      lis[j].setAttribute('aria-selected', isSelected ? 'true' : 'false');
    }
  };

  InkDropdown.prototype.selectOption = function (value, fireChange) {
    if (!this.select) return;
    var changed = this.select.value !== value;
    this.select.value = value;
    this.syncFromSelect();
    this.hide();
    if (changed && fireChange) this.select.dispatchEvent(makeChangeEvent());
  };

  InkDropdown.prototype.setValue = function (value, silent) {
    if (!this.select) return;
    this.select.value = value;
    this.syncFromSelect();
    if (!silent) this.select.dispatchEvent(makeChangeEvent());
  };

  InkDropdown.prototype.getValue = function () {
    return this.select ? this.select.value : '';
  };

  InkDropdown.prototype.refresh = function () {
    this.renderOptions();
    this.syncFromSelect();
  };

  InkDropdown.prototype.show = function () {
    if (this.open || !this.root) return;
    this.open = true;
    if (this.root.classList) this.root.classList.add('is-open');
    this.trigger.setAttribute('aria-expanded', 'true');
  };

  InkDropdown.prototype.hide = function () {
    if (!this.open || !this.root) return;
    this.open = false;
    if (this.root.classList) this.root.classList.remove('is-open');
    this.trigger.setAttribute('aria-expanded', 'false');
  };

  InkDropdown.prototype.toggle = function () {
    if (this.open) this.hide(); else this.show();
  };

  InkDropdown.prototype.moveFocus = function (delta) {
    if (!this.menu || !this.menu.querySelectorAll) return;
    var lis = this.menu.querySelectorAll('.ink-dd-option');
    if (!lis.length) return;
    var active = -1;
    for (var i = 0; i < lis.length; i++) {
      if (document.activeElement === lis[i]) { active = i; break; }
    }
    if (active < 0) active = 0;
    else active = (active + delta + lis.length) % lis.length;
    if (lis[active].focus) lis[active].focus();
  };

  global.InkDropdown = {
    AUTO_VALUE: AUTO_VALUE,
    mount: function (id) {
      var el = typeof id === 'string' ? byId(id) : id;
      if (!el) return null;
      var key = el.id || '';
      if (instances[key]) { instances[key].refresh(); return instances[key]; }
      instances[key] = new InkDropdown(el);
      return instances[key];
    },
    refresh: function (id) {
      var inst = instances[id];
      if (inst) { inst.refresh(); return inst; }
      if (byId(id)) return this.mount(id);
      return null;
    },
    setValue: function (id, value, silent) {
      var inst = instances[id] || this.mount(id);
      if (inst) inst.setValue(value, silent);
    },
    getValue: function (id) {
      var el = byId(id);
      return el ? el.value : '';
    },
    getInstance: function (id) { return instances[id] || null; },
    hideAll: function () {
      Object.keys(instances).forEach(function (k) { instances[k].hide(); });
    }
  };

  document.addEventListener('click', function (e) {
    Object.keys(instances).forEach(function (k) {
      var inst = instances[k];
      if (inst && inst.open && inst.root && inst.root.contains &&
          !inst.root.contains(e.target)) inst.hide();
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      Object.keys(instances).forEach(function (k) { instances[k].hide(); });
    }
  });
})(window);
