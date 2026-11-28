// 动态下拉选项：读取画布上实际存在的控件 ID
function buttonOptions() {
  const widgets = window.uiDesigner ? window.uiDesigner.getWidgets() : [];
  const seen = [];
  widgets.forEach(w => {
    if (w.type === 'Button' && !seen.includes(w.id)) seen.push(w.id);
  });
  // 保底选项，确保下拉菜单不为空
  if (seen.length === 0) seen.push('btn1');
  return seen.map(id => [id, id]);
}

function controlOptions() {
  const widgets = window.uiDesigner ? window.uiDesigner.getWidgets() : [];
  const seen = [];
  widgets.forEach(w => {
    if (!seen.includes(w.id)) seen.push(w.id);
  });
  if (seen.length === 0) seen.push('tv1');
  return seen.map(id => [id, id]);
}

// 生成唯一 ID 用于逻辑运算中间变量
let logicVarCounter = 0;

Blockly.defineBlocksWithJsonArray([
  // ========== 事件类 ==========
  {
    type: 'event_btn_click',
    message0: '当按钮 %1 被点击',
    args0: [{
      type: 'field_dropdown',
      name: 'BTN_ID',
      options: buttonOptions
    }],
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'DO' }],
    colour: 120,
    tooltip: '按钮点击事件'
  },
  {
    type: 'event_on_create',
    message0: '当打开屏幕时',
    args1: [{ type: 'input_statement', name: 'DO' }],
    colour: 120,
    tooltip: 'Activity 创建时触发'
  },
  // ========== 控件操作 ==========
  {
    type: 'set_text',
    message0: '设置文本 %1 内容为 %2',
    args0: [
      {
        type: 'field_dropdown',
        name: 'CTRL',
        options: controlOptions
      },
      { type: 'input_value', name: 'TEXT', check: 'String' }
    ],
    previousStatement: null,
    nextStatement: null,
    colour: 200,
    tooltip: '修改文本控件内容'
  },
  // ========== 文本 ==========
  {
    type: 'text',
    message0: '%1',
    args0: [{ type: 'field_input', name: 'TEXT', text: '' }],
    output: 'String',
    colour: 160,
    tooltip: '文本内容'
  },
  // ========== 逻辑运算 ==========
  {
    type: 'logic_boolean',
    message0: '%1',
    args0: [{ type: 'field_dropdown', name: 'BOOL', options: [['真', 'true'], ['假', 'false']] }],
    output: 'Boolean',
    colour: 210,
    tooltip: '布尔值'
  },
  {
    type: 'logic_compare',
    message0: '%1 %2 %3',
    args0: [
      { type: 'input_value', name: 'A', check: 'Number' },
      { type: 'field_dropdown', name: 'OP', options: [['=', '=='], ['≠', '!='], ['>', '>'], ['<', '<'], ['≥', '>='], ['≤', '<=']] },
      { type: 'input_value', name: 'B', check: 'Number' }
    ],
    output: 'Boolean',
    colour: 210,
    tooltip: '比较运算'
  },
  {
    type: 'logic_and',
    message0: '%1 且 %2',
    args0: [
      { type: 'input_value', name: 'A', check: 'Boolean' },
      { type: 'input_value', name: 'B', check: 'Boolean' }
    ],
    output: 'Boolean',
    colour: 210,
    tooltip: '逻辑与'
  },
  {
    type: 'logic_or',
    message0: '%1 或 %2',
    args0: [
      { type: 'input_value', name: 'A', check: 'Boolean' },
      { type: 'input_value', name: 'B', check: 'Boolean' }
    ],
    output: 'Boolean',
    colour: 210,
    tooltip: '逻辑或'
  },
  {
    type: 'logic_not',
    message0: '非 %1',
    args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }],
    output: 'Boolean',
    colour: 210,
    tooltip: '逻辑非'
  },
  {
    type: 'logic_if',
    message0: '如果 %1 那么 %2',
    args0: [
      { type: 'input_value', name: 'COND', check: 'Boolean' },
      { type: 'input_statement', name: 'DO' }
    ],
    previousStatement: null,
    nextStatement: null,
    colour: 210,
    tooltip: '条件判断'
  },
  {
    type: 'logic_if_else',
    message0: '如果 %1 那么 %2 否则 %3',
    args0: [
      { type: 'input_value', name: 'COND', check: 'Boolean' },
      { type: 'input_statement', name: 'DO' },
      { type: 'input_statement', name: 'ELSE' }
    ],
    previousStatement: null,
    nextStatement: null,
    colour: 210,
    tooltip: '条件判断（否则）'
  }
]);

// Blockly 工作区（按需初始化，避免在隐藏容器中计算尺寸为 0）
let workspace = null;

function initBlocks() {
  if (workspace) return workspace;
  try {
    workspace = Blockly.inject('blocklyDiv', {
      toolbox: document.getElementById('toolbox'),
      grid: { spacing: 20, length: 3, colour: '#ccc', snap: true },
      zoom: { controls: true, wheel: true },
      trashcan: true,
      media: '../node_modules/blockly/media/',
      comments: false,
      sounds: false
    });
    window.workspace = workspace;

    // 创建默认积木块
    const event = workspace.newBlock('event_btn_click');
    const setText = workspace.newBlock('set_text');
    const text = workspace.newBlock('text');
    text.setFieldValue('Hello CoCo!', 'TEXT');
    setText.getInput('TEXT').connection.connect(text.outputConnection);
    event.getInput('DO').connection.connect(setText.previousConnection);
    [text, setText, event].forEach(block => block.initSvg());
    event.render();

    return workspace;
  } catch (e) {
    console.error('Blockly 初始化失败:', e);
    return null;
  }
}

// 暴露初始化函数，供 index.html 在首次切换到积木标签时调用
window.initBlocks = initBlocks;
