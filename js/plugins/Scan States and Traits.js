//=============================================================================
// Andrew_EnemyScanTraitHeaders.js
//=============================================================================

/*:
 * @plugindesc v1.02 Splits the Enemy Status scan's state list into "Traits" and "States" sections.
 * @author Andrew
 *
 * @param Traits Header Text
 * @desc Text of the first header line.
 * @default Traits
 *
 * @param States Header Text
 * @desc Text of the second header line.
 * @default States
 *
 * @param Header Color
 * @desc Hex color used for both header lines (e.g. #FFD700).
 * @default #FFD700
 *
 * @param Show Empty Sections
 * @desc Show a header even when nothing is listed under it? (true / false)
 * @default true
 *
 * @help
 * ============================================================================
 * Andrew_EnemyScanTraitHeaders v1.02
 * ============================================================================
 * Changes the state list on the Enemy Status (scan) page, added by
 * ADRI_InBattleEnemyStatus.js, so it reads:
 *
 *   Traits
 *     (every state whose notetag contains <Trait>)
 *   States
 *     (every other state, followed by any buffs / debuffs)
 *
 * The two header lines are centered, drawn in gold (#FFD700, configurable),
 * and are not selectable; the cursor skips over them.
 * If the enemy has no states or buffs at all, the normal "Healthy" line is
 * shown and no headers are added.
 *
 * State Notetag:
 *   <Trait>
 *   - Lists this state under the "Traits" header.
 *
 * The party-side status list is not touched.
 *
 * Requires YEP_X_InBattleStatus.js and ADRI_InBattleEnemyStatus.js.
 * Place this plugin below both of them.
 */

(function() {

  if (typeof Window_InBattleEnemyStateList === 'undefined') {
    console.error('Andrew_EnemyScanTraitHeaders: Window_InBattleEnemyStateList ' +
      'was not found. Load this plugin below ADRI_InBattleEnemyStatus.js.');
    return;
  }

  var script = document.currentScript;
  var pluginName = 'Andrew_EnemyScanTraitHeaders';
  if (script && script.src) {
    pluginName = decodeURIComponent(script.src.split('/').pop().replace(/\.js.*$/i, ''));
  }
  var params = PluginManager.parameters(pluginName);

  var TRAITS_TEXT = String(params['Traits Header Text'] || 'Traits');
  var STATES_TEXT = String(params['States Header Text'] || 'States');
  var HEADER_COLOR = String(params['Header Color'] || '#FFD700').trim();
  if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(HEADER_COLOR)) HEADER_COLOR = '#FFD700';
  var SHOW_EMPTY = String(params['Show Empty Sections'] || 'true').toLowerCase() === 'true';

  // Header markers. They deliberately do not contain "buff <n>" so YEP's own
  // buff-row detection never mistakes them for a buff.
  var HEADER_TRAITS = 'ANDREW_HEADER_TRAITS';
  var HEADER_STATES = 'ANDREW_HEADER_STATES';

  function isHeader(item) {
    return item === HEADER_TRAITS || item === HEADER_STATES;
  }

  // Cache of state id -> has <Trait>
  var traitCache = {};
  function isTraitState(state) {
    if (!state || typeof state !== 'object') return false;
    if (traitCache[state.id] === undefined) {
      traitCache[state.id] = /<Trait>/i.test(state.note || '');
    }
    return traitCache[state.id];
  }

  var proto = Window_InBattleEnemyStateList.prototype;

  //---------------------------------------------------------------------------
  // Build the list: [Traits header, trait states..., States header, rest...]
  //---------------------------------------------------------------------------
  var _makeItemList = proto.makeItemList;
  proto.makeItemList = function() {
    _makeItemList.call(this);
    var data = this._data || [];
    // Nothing but the "Healthy" placeholder: leave as is.
    if (data.length === 1 && data[0] === null) return;

    var traits = [];
    var others = [];
    for (var i = 0; i < data.length; ++i) {
      var item = data[i];
      if (item === null || isHeader(item)) continue;
      if (isTraitState(item)) {
        traits.push(item);
      } else {
        others.push(item);
      }
    }

    var result = [];
    if (traits.length > 0 || SHOW_EMPTY) {
      result.push(HEADER_TRAITS);
      result = result.concat(traits);
    }
    if (others.length > 0 || SHOW_EMPTY) {
      result.push(HEADER_STATES);
      result = result.concat(others);
    }
    this._data = result.length > 0 ? result : [null];
  };

  //---------------------------------------------------------------------------
  // Drawing
  //---------------------------------------------------------------------------
  var _drawItem = proto.drawItem;
  proto.drawItem = function(index) {
    var item = this._data[index];
    if (!isHeader(item)) return _drawItem.call(this, index);
    var rect = this.itemRect(index);
    rect.width -= this.textPadding();
    this.changeTextColor(HEADER_COLOR);
    var text = item === HEADER_TRAITS ? TRAITS_TEXT : STATES_TEXT;
    this.drawText(text, rect.x, rect.y, rect.width, 'center');
    this.resetTextColor();
  };

  //---------------------------------------------------------------------------
  // Help window: headers have no description
  //---------------------------------------------------------------------------
  var _updateHelp = proto.updateHelp;
  proto.updateHelp = function() {
    if (isHeader(this.item())) {
      this._helpWindow.setText('');
      return;
    }
    _updateHelp.call(this);
  };

  //---------------------------------------------------------------------------
  // Cursor: skip over header lines
  //---------------------------------------------------------------------------
  proto._andrewHeaderDir = 1;

  proto.andrewSkipHeaders = function(index) {
    var data = this._data;
    if (!data || index < 0 || index >= data.length) return index;
    if (!isHeader(data[index])) return index;
    var dir = this._andrewHeaderDir >= 0 ? 1 : -1;
    var i;
    // Preferred direction first, then the other way.
    for (i = index; i >= 0 && i < data.length; i += dir) {
      if (!isHeader(data[i])) return i;
    }
    for (i = index; i >= 0 && i < data.length; i -= dir) {
      if (!isHeader(data[i])) return i;
    }
    return index;
  };

  var _select = proto.select;
  proto.select = function(index) {
    _select.call(this, this.andrewSkipHeaders(index));
  };

  var _cursorDown = proto.cursorDown;
  proto.cursorDown = function(wrap) {
    this._andrewHeaderDir = 1;
    _cursorDown.call(this, wrap);
    this._andrewHeaderDir = 1;
  };

  var _cursorUp = proto.cursorUp;
  proto.cursorUp = function(wrap) {
    this._andrewHeaderDir = -1;
    _cursorUp.call(this, wrap);
    this._andrewHeaderDir = 1;
  };

})();