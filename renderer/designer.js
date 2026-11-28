// UI 设计器：Android 控件可视化拖拽设计画布
// 支持：从控件面板拖拽控件到画布、画布内拖动调整位置、选中框、属性编辑、导出 XML 布局

(function () {
  // ========== 控件元数据（分组折叠面板） ==========
  const WIDGET_GROUPS = [
    {
      name: '可见控件',
      icon: '👁️',
      collapsed: false,
      widgets: [
        {
          type: 'Button',
          label: '按钮',
          defaultText: '按钮',
          defaultId: 'btn',
          defaultWidth: 'wrap_content',
          defaultHeight: 'wrap_content',
          defaultX: 100,
          defaultY: 100,
          colour: '#4CAF50',
          icon: '🖱️',
          xmlTag: 'Button',
          defaultAttrs: { text: '按钮' },
          visible: true
        },
        {
          type: 'TextView',
          label: '文本视图',
          defaultText: '文本',
          defaultId: 'tv',
          defaultWidth: 'wrap_content',
          defaultHeight: 'wrap_content',
          defaultX: 100,
          defaultY: 160,
          colour: '#2196F3',
          icon: '📝',
          xmlTag: 'TextView',
          defaultAttrs: { text: '文本' },
          visible: true
        },
        {
          type: 'EditText',
          label: '输入框',
          defaultText: '',
          defaultId: 'et',
          defaultWidth: 'match_parent',
          defaultHeight: 'wrap_content',
          defaultX: 100,
          defaultY: 220,
          colour: '#FF9800',
          icon: '✏️',
          xmlTag: 'EditText',
          defaultAttrs: { text: '', hint: '请输入' },
          visible: true
        },
        {
          type: 'ImageView',
          label: '图片视图',
          defaultText: '',
          defaultId: 'iv',
          defaultWidth: 'wrap_content',
          defaultHeight: 'wrap_content',
          defaultX: 100,
          defaultY: 280,
          colour: '#9C27B0',
          icon: '🖼️',
          xmlTag: 'ImageView',
          defaultAttrs: { src: '@drawable/ic_launcher' },
          visible: true
        }
      ]
    },
    {
      name: '不可见控件',
      icon: '👻',
      collapsed: true,
      widgets: [
        {
          type: 'LinearLayout',
          label: '线性布局',
          defaultText: '',
          defaultId: 'll',
          defaultWidth: 'match_parent',
          defaultHeight: 'match_parent',
          defaultX: 100,
          defaultY: 100,
          colour: '#795548',
          icon: '📦',
          xmlTag: 'LinearLayout',
          defaultAttrs: { orientation: 'vertical' },
          visible: false
        },
        {
          type: 'ScrollView',
          label: '滚动视图',
          defaultText: '',
          defaultId: 'sv',
          defaultWidth: 'match_parent',
          defaultHeight: 'match_parent',
          defaultX: 100,
          defaultY: 200,
          colour: '#607D8B',
          icon: '📜',
          xmlTag: 'ScrollView',
          defaultAttrs: {},
          visible: false
        },
        {
          type: 'ProgressBar',
          label: '进度条',
          defaultText: '',
          defaultId: 'pb',
          defaultWidth: 'wrap_content',
          defaultHeight: 'wrap_content',
          defaultX: 100,
          defaultY: 300,
          colour: '#FFC107',
          icon: '⏳',
          xmlTag: 'ProgressBar',
          defaultAttrs: {},
          visible: false
        }
      ]
    },
    {
      name: '自定义控件',
      icon: '⚙️',
      collapsed: true,
      widgets: [
        {
          type: 'CustomView',
          label: '自定义视图',
          defaultText: '',
          defaultId: 'cv',
          defaultWidth: 'wrap_content',
          defaultHeight: 'wrap_content',
          defaultX: 100,
          defaultY: 100,
          colour: '#9E9E9E',
          icon: '⚙️',
          xmlTag: 'CustomView',
          defaultAttrs: {},
          visible: true
        }
      ]
    }
  ];

  // 属性定义：(key, label, inputType)
  const PROPS = [
    { key: 'id', label: '控件 ID', type: 'text' },
    { key: 'text', label: '显示文本', type: 'text' },
    { key: 'hint', label: '提示文本', type: 'text' },
    { key: 'width', label: '宽度', type: 'select', options: ['match_parent', 'wrap_content'] },
    { key: 'height', label: '高度', type: 'select', options: ['match_parent', 'wrap_content'] },
    { key: 'orientation', label: '布局方向', type: 'select', options: ['vertical', 'horizontal'] },
    { key: 'src', label: '图片资源', type: 'text' }
  ];

  // ========== 状态 ==========
  const canvas = document.getElementById('designerCanvas');
  const widgetPanel = document.getElementById('widgetPanel');
  const propPanel = document.getElementById('propPanel');

  let widgets = [];            // 画布上的控件实例 { id, type, x, y, w, h, attrs }
  let selectedWidget = null;   // 当前选中的控件
  let dragSource = null;       // 正在拖拽的源 { type, fromPanel }
  let dragOffset = { x: 0, y: 0 }; // 鼠标相对控件左上角的偏移
  let nextSuffix = {};         // 用于生成唯一 ID 后缀

  // ========== 初始化 ==========
  function init() {
    renderWidgetPanel();
    renderCanvas();
    renderPropPanel(null);
    setupCanvasDrop();
  }

  // 渲染左侧控件面板（分组折叠面板）
  function renderWidgetPanel() {
    widgetPanel.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'panel-title';
    title.textContent = '控件面板';
    widgetPanel.appendChild(title);

    WIDGET_GROUPS.forEach(group => {
      const groupEl = document.createElement('div');
      groupEl.className = 'widget-group';

      const header = document.createElement('div');
      header.className = 'widget-group-header';
      header.style.display = 'flex';
      header.style.alignItems = 'center';
      header.style.gap = '6px';
      header.style.padding = '8px 12px';
      header.style.background = '#e9ecef';
      header.style.cursor = 'pointer';
      header.style.fontWeight = '600';
      header.style.fontSize = '13px';
      header.style.borderBottom = '1px solid #ddd';
      header.innerHTML = `<span class="group-icon">${group.icon}</span><span class="group-name">${group.name}</span><span class="group-arrow" style="margin-left:auto;">${group.collapsed ? '▶' : '▼'}</span>`;
      header.addEventListener('click', () => {
        group.collapsed = !group.collapsed;
        listEl.style.display = group.collapsed ? 'none' : 'block';
        header.querySelector('.group-arrow').textContent = group.collapsed ? '▶' : '▼';
      });

      const listEl = document.createElement('div');
      listEl.className = 'widget-group-list';
      listEl.style.display = group.collapsed ? 'none' : 'block';
      listEl.style.padding = '4px 0';

      group.widgets.forEach(w => {
        const item = document.createElement('div');
        item.className = 'widget-item';
        item.draggable = true;
        item.dataset.type = w.type;
        item.innerHTML = `
          <span class="widget-icon">${w.icon}</span>
          <span class="widget-label">${w.label}</span>
        `;
        // 拖拽开始
        item.addEventListener('dragstart', e => {
          dragSource = { type: w.type, fromPanel: true };
          e.dataTransfer.setData('text/plain', w.type);
          e.dataTransfer.effectAllowed = 'copy';
          item.classList.add('dragging');
          // 面板拖拽时重置偏移，避免被画布内拖动的残留值污染
          dragOffset.x = 0;
          dragOffset.y = 0;
        });
        item.addEventListener('dragend', () => {
          item.classList.remove('dragging');
          dragSource = null;
        });
        listEl.appendChild(item);
      });

      groupEl.appendChild(header);
      groupEl.appendChild(listEl);
      widgetPanel.appendChild(groupEl);
    });
  }

  // 向画布添加控件
  function addWidget(type, x, y) {
    // 在所有分组中查找控件元数据
    let meta = null;
    WIDGET_GROUPS.forEach(g => {
      const found = g.widgets.find(w => w.type === type);
      if (found) meta = found;
    });
    if (!meta) return;

    // 生成唯一 ID：btn1, btn2, ...
    if (!nextSuffix[type]) nextSuffix[type] = 0;
    nextSuffix[type]++;
    const baseId = meta.defaultId || type.toLowerCase();
    const id = baseId + nextSuffix[type];

    const widget = {
      id,
      type,
      x,
      y,
      w: meta.defaultWidth === 'match_parent' ? 200 : 120,
      h: meta.defaultHeight === 'match_parent' ? 50 : 44,
      attrs: { ...meta.defaultAttrs, id }
    };
    widgets.push(widget);
    selectWidget(widget);
    renderCanvas();
    notifyCount();
  }

  // 画布拖放设置
  function setupCanvasDrop() {
    canvas.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });
    canvas.addEventListener('drop', e => {
      e.preventDefault();
      const type = e.dataTransfer.getData('text/plain');
      if (!type) return;
      // offsetX/offsetY 直接相对于 canvas 的 padding box，无需手动换算
      const x = e.offsetX - dragOffset.x;
      const y = e.offsetY - dragOffset.y;
      addWidget(type, x, y);
    });
  }

  // 渲染画布上的所有控件
  function renderCanvas() {
    canvas.innerHTML = '';
    widgets.forEach(w => {
      const el = document.createElement('div');
      el.className = 'design-widget ' + (selectedWidget === w ? 'selected' : '');
      el.dataset.id = w.id;
      el.style.left = w.x + 'px';
      el.style.top = w.y + 'px';
      el.style.width = w.w + 'px';
      el.style.height = w.h + 'px';
      el.style.backgroundColor = getWidgetColour(w.type);
      el.style.color = '#fff';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.fontSize = '12px';
      el.style.cursor = 'move';
      el.style.userSelect = 'none';
      el.style.borderRadius = '4px';
      el.style.border = selectedWidget === w ? '2px dashed #fff' : '1px solid rgba(255,255,255,0.6)';
      el.style.boxSizing = 'border-box';

      const label = document.createElement('div');
      label.style.pointerEvents = 'none';
      label.textContent = w.id + (w.attrs.text ? '\n' + w.attrs.text : '');
      label.style.whiteSpace = 'pre-line';
      label.style.textAlign = 'center';
      el.appendChild(label);

      // 选中点击
      el.addEventListener('mousedown', e => {
        e.stopPropagation();
        selectWidget(w);
        // 记录拖动起点（相对于 canvas 内容区，扣除 padding:16px）
        const rect = canvas.getBoundingClientRect();
        const startX = e.clientX - rect.left - 16;
        const startY = e.clientY - rect.top - 16;
        const initialX = w.x;
        const initialY = w.y;
        const onMove = ev => {
          const r = canvas.getBoundingClientRect();
          const x = ev.clientX - r.left - 16;
          const y = ev.clientY - r.top - 16;
          w.x = initialX + (x - startX);
          w.y = initialY + (y - startY);
          clampWidget(w);
          renderCanvas();
          reSelect(w);
        };
        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        };
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });

      // 删除按钮（画布控件右上角）
      const delBtnCanvas = document.createElement('div');
      delBtnCanvas.textContent = '✕';
      delBtnCanvas.style.position = 'absolute';
      delBtnCanvas.style.top = '-8px';
      delBtnCanvas.style.right = '-8px';
      delBtnCanvas.style.width = '18px';
      delBtnCanvas.style.height = '18px';
      delBtnCanvas.style.background = '#dc3545';
      delBtnCanvas.style.color = '#fff';
      delBtnCanvas.style.borderRadius = '50%';
      delBtnCanvas.style.display = 'flex';
      delBtnCanvas.style.alignItems = 'center';
      delBtnCanvas.style.justifyContent = 'center';
      delBtnCanvas.style.fontSize = '12px';
      delBtnCanvas.style.cursor = 'pointer';
      delBtnCanvas.style.zIndex = '10';
      delBtnCanvas.style.border = '2px solid #fff';
      delBtnCanvas.style.pointerEvents = 'auto';
      delBtnCanvas.addEventListener('click', e => {
        e.stopPropagation();
        widgets = widgets.filter(x => x !== w);
        selectWidget(null);
        renderCanvas();
        notifyCount();
      });
      el.appendChild(delBtnCanvas);

      // 双击编辑文本
      el.addEventListener('dblclick', () => {
        const newText = prompt('编辑显示文本：', w.attrs.text || '');
        if (newText !== null) {
          w.attrs.text = newText;
          renderCanvas();
        }
      });

      canvas.appendChild(el);
    });
  }

  function clampWidget(w) {
    const rect = canvas.getBoundingClientRect();
    if (w.x < 0) w.x = 0;
    if (w.y < 0) w.y = 0;
    if (w.x + w.w > rect.width) w.x = rect.width - w.w;
    if (w.y + w.h > rect.height) w.y = rect.height - w.h;
  }

  function reSelect(w) {
    renderCanvas();
    renderPropPanel(w);
  }

  function selectWidget(w) {
    selectedWidget = w;
    renderCanvas();
    renderPropPanel(w);
  }

  // 画布背景点击取消选中
  canvas.addEventListener('mousedown', () => {
    selectWidget(null);
  });

  // Delete 键删除选中控件
  document.addEventListener('keydown', e => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedWidget) {
        widgets = widgets.filter(x => x !== selectedWidget);
        selectWidget(null);
        renderCanvas();
        notifyCount();
      }
    }
  });

  // ========== 属性编辑器 ==========
  function renderPropPanel(w) {
    propPanel.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'panel-title';
    title.textContent = '属性编辑器';
    propPanel.appendChild(title);

    if (!w) {
      const empty = document.createElement('div');
      empty.className = 'prop-empty';
      empty.textContent = '请在画布上选中一个控件';
      propPanel.appendChild(empty);
      return;
    }

    const form = document.createElement('div');
    form.className = 'prop-form';

    PROPS.forEach(p => {
      const row = document.createElement('div');
      row.className = 'prop-row';

      const label = document.createElement('label');
      label.textContent = p.label;
      row.appendChild(label);

      if (p.type === 'select') {
        const select = document.createElement('select');
        p.options.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt;
          option.selected = w.attrs[p.key] === opt;
          select.appendChild(option);
        });
        select.value = w.attrs[p.key] || p.options[0];
        select.addEventListener('change', e => {
          w.attrs[p.key] = e.target.value;
          if (p.key === 'width') w.w = e.target.value === 'match_parent' ? 200 : 120;
          if (p.key === 'height') w.h = e.target.value === 'match_parent' ? 50 : 44;
          renderCanvas();
        });
        row.appendChild(select);
      } else {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = w.attrs[p.key] || '';
        input.addEventListener('mousedown', e => e.stopPropagation());
        input.addEventListener('input', e => {
          w.attrs[p.key] = e.target.value;
          renderCanvas();
        });
        row.appendChild(input);

        // ImageView 的 src 属性：添加“选择图片”按钮
        if (p.key === 'src' && w.type === 'ImageView') {
          const btn = document.createElement('button');
          btn.textContent = '选择图片';
          btn.style.marginLeft = '8px';
          btn.style.padding = '4px 8px';
          btn.style.fontSize = '11px';
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const filePath = await window.api.selectImage();
            if (filePath) {
              // 使用相对路径或文件名，适合 Android 引用
              w.attrs.src = filePath;
              input.value = filePath;
              renderCanvas();
            }
          });
          row.appendChild(btn);
        }
      }

      form.appendChild(row);
    });

    // 删除按钮
    const delBtn = document.createElement('button');
    delBtn.className = 'prop-delete';
    delBtn.textContent = '删除控件';
    delBtn.onclick = () => {
      widgets = widgets.filter(x => x !== w);
      selectWidget(null);
      renderCanvas();
      notifyCount();
    };
    form.appendChild(delBtn);

    propPanel.appendChild(form);
  }

  function getWidgetColour(type) {
    let meta = null;
    WIDGET_GROUPS.forEach(g => {
      const found = g.widgets.find(w => w.type === type);
      if (found) meta = found;
    });
    return meta ? meta.colour : '#999';
  }

  function notifyCount() {
    const el = document.getElementById('widgetCount');
    if (el) el.textContent = '控件数：' + widgets.length;
  }

  // ========== 导出 XML 布局 ==========
  function exportXml() {
    if (widgets.length === 0) return '';
    let xml = '<?xml version="1.0" encoding="utf-8"?>\n';
    xml += '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n';
    xml += '    android:layout_width="match_parent"\n';
    xml += '    android:layout_height="match_parent"\n';
    xml += '    android:orientation="vertical"\n';
    xml += '    android:padding="16dp">\n';

    widgets.forEach(w => {
      xml += `    <${w.xmlTag || w.type}\n`;
      xml += `        android:id="@+id/${w.id}"\n`;
      xml += `        android:layout_width="${w.attrs.width || 'wrap_content'}"\n`;
      xml += `        android:layout_height="${w.attrs.height || 'wrap_content'}"\n`;
      if (w.attrs.text !== undefined && w.attrs.text !== '') {
        xml += `        android:text="${escapeXml(w.attrs.text)}"\n`;
      }
      if (w.attrs.hint) {
        xml += `        android:hint="${escapeXml(w.attrs.hint)}"\n`;
      }
      if (w.attrs.src) {
        xml += `        android:src="${escapeXml(w.attrs.src)}"\n`;
      }
      xml += '    />\n';
    });

    xml += '</LinearLayout>';
    return xml;
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function logMessage(msg) {
    const logEl = document.getElementById('log');
    if (logEl) {
      logEl.textContent += msg + '\n';
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  async function saveDesign(filePath) {
    const result = await window.api.saveDesign({ widgets, filePath });
    if (result) logMessage(`设计已保存到：${result}`);
    return result;
  }

  async function loadDesign() {
    const result = await window.api.loadDesign();
    if (!result) return null;
    const { widgets: list, filePath } = result;
    widgets.length = 0;
    widgets.push(...list);
    renderCanvas();
    renderPropPanel(selectedWidget);
    notifyCount();
    logMessage(`设计已从打开：${filePath}`);
    return { widgets, filePath };
  }

  // ========== 暴露 API ==========
  window.uiDesigner = {
    init,
    addWidget,
    selectWidget,
    exportXml,
    saveDesign,
    loadDesign,
    getWidgets: () => widgets,
    setWidgets: (list) => { widgets = list; renderCanvas(); renderPropPanel(selectedWidget); }
  };

  // DOM 加载后自动初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
