const JAVA_TEMPLATE = `package com.coco.generated;

import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import android.view.View;

public class MainActivity extends Activity {
    {{DEFINITIONS}}

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.main);
{{ON_CREATE}}
    }
}`;

class JavaGenerator extends Blockly.CodeGenerator {
  constructor() {
    super('Java');
    this.definitions_ = {};
  }

  init(workspace) {
    super.init(workspace);
    this.definitions_ = {};
  }

  finish(code) {
    return Object.values(this.definitions_).join('\n') + '\n' + code;
  }
}

const gen = new JavaGenerator();
const ORDER_ATOMIC = 0;

gen.forBlock['event_btn_click'] = function (block, generator) {
  const btnId = block.getFieldValue('BTN_ID');
  const body = generator.statementToCode(block, 'DO');
  return `findViewById(R.id.${btnId}).setOnClickListener(v -> {\n${body}});\n`;
};

gen.forBlock['event_on_create'] = function (block, generator) {
  const body = generator.statementToCode(block, 'DO');
  return `${body}`;
};

gen.forBlock['set_text'] = function (block, generator) {
  const ctrl = block.getFieldValue('CTRL');
  const text = generator.valueToCode(block, 'TEXT', ORDER_ATOMIC) || '""';
  return `((TextView)findViewById(R.id.${ctrl})).setText(${text});\n`;
};

gen.forBlock['text'] = function (block) {
  return [JSON.stringify(block.getFieldValue('TEXT') || ''), ORDER_ATOMIC];
};

// ========== 逻辑运算生成器 ==========
gen.forBlock['logic_boolean'] = function (block) {
  const val = block.getFieldValue('BOOL') === 'true' ? 'true' : 'false';
  return [val, ORDER_ATOMIC];
};

gen.forBlock['logic_compare'] = function (block, generator) {
  const a = generator.valueToCode(block, 'A', ORDER_ATOMIC) || '0';
  const op = block.getFieldValue('OP');
  const b = generator.valueToCode(block, 'B', ORDER_ATOMIC) || '0';
  return [`${a} ${op} ${b}`, ORDER_ATOMIC];
};

gen.forBlock['logic_and'] = function (block, generator) {
  const a = generator.valueToCode(block, 'A', ORDER_ATOMIC) || 'false';
  const b = generator.valueToCode(block, 'B', ORDER_ATOMIC) || 'false';
  return [`${a} && ${b}`, ORDER_ATOMIC];
};

gen.forBlock['logic_or'] = function (block, generator) {
  const a = generator.valueToCode(block, 'A', ORDER_ATOMIC) || 'false';
  const b = generator.valueToCode(block, 'B', ORDER_ATOMIC) || 'false';
  return [`${a} || ${b}`, ORDER_ATOMIC];
};

gen.forBlock['logic_not'] = function (block, generator) {
  const a = generator.valueToCode(block, 'A', ORDER_ATOMIC) || 'false';
  return [`!${a}`, ORDER_ATOMIC];
};

gen.forBlock['logic_if'] = function (block, generator) {
  const cond = generator.valueToCode(block, 'COND', ORDER_ATOMIC) || 'false';
  const body = generator.statementToCode(block, 'DO');
  return `if (${cond}) {\n${body}}\n`;
};

gen.forBlock['logic_if_else'] = function (block, generator) {
  const cond = generator.valueToCode(block, 'COND', ORDER_ATOMIC) || 'false';
  const body = generator.statementToCode(block, 'DO');
  const elseBody = generator.statementToCode(block, 'ELSE');
  return `if (${cond}) {\n${body}} else {\n${elseBody}}\n`;
};

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 从 UI 设计器画布状态生成 Android XML 布局文件内容。
 * 如果画布为空，返回一个包含默认 tv1/btn1 的最小布局（保持向后兼容）。
 */
function generateXml() {
  const widgets = window.uiDesigner ? window.uiDesigner.getWidgets() : [];

  let xml = '<?xml version="1.0" encoding="utf-8"?>\n';
  xml += '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n';
  xml += '    android:layout_width="match_parent"\n';
  xml += '    android:layout_height="match_parent"\n';
  xml += '    android:orientation="vertical"\n';
  xml += '    android:padding="16dp">\n';

  if (widgets.length === 0) {
    // 向后兼容：保留原始默认布局
    xml += '    <TextView android:id="@+id/tv1"\n';
    xml += '        android:layout_width="wrap_content"\n';
    xml += '        android:layout_height="wrap_content"\n';
    xml += '        android:text="Hello CoCo"\n';
    xml += '        android:textSize="20sp" />\n';
    xml += '    <Button android:id="@+id/btn1"\n';
    xml += '        android:layout_width="wrap_content"\n';
    xml += '        android:layout_height="wrap_content"\n';
    xml += '        android:text="点我" />\n';
  } else {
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
  }

  xml += '</LinearLayout>';
  return xml;
}

window.generateJava = function () {
  gen.init(window.workspace);
  const topBlocks = window.workspace.getTopBlocks(true)
    .filter(block => block.isEnabled());
  const onCreateParts = [];
  topBlocks.forEach(block => {
    if (block.type === 'event_btn_click' || block.type === 'event_on_create') {
      onCreateParts.push(gen.blockToCode(block));
    }
  });
  const onCreate = gen.prefixLines(onCreateParts.join(''), '        ');
  const definitions = Object.values(gen.definitions_).join('\n');

  return JAVA_TEMPLATE
    .replace('{{DEFINITIONS}}', definitions)
    .replace('{{ON_CREATE}}', onCreate || '        ');
};

// 暴露 XML 生成器
window.generateXml = generateXml;
