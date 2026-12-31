//=============================================================================
// Andrew_StateDurationText.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_StateDurationText = true;

//=============================================================================
/*:
 * @plugindesc v1.01 [Duration] in a state's help description shows the turns
 * left on the battler being viewed.
 * @author Andrew
 *
 * @help
 * Put [Duration] in a state's help description:
 *
 *   <Help Description>
 *   Defense is lowered. Turns left: [Duration]
 *   </Help Description>
 *
 * States with no turn-based removal (including passives) show "-".
 *
 * Made for YEP_X_InBattleStatus. Load below the YEP plugins.
 */
//=============================================================================

(function() {

    var tag = /\[Duration\]/i;

    function findListWindow(node, help) {
        var found = null;
        (node.children || []).forEach(function(child) {
            var hit = child._helpWindow === help && (child._battler || child._enemy)
                ? child : findListWindow(child, help);
            if (hit && (!found || (hit.active && !found.active))) found = hit;
        });
        return found;
    }

    function durationText(help) {
        var scene = SceneManager._scene;
        var list = scene ? findListWindow(scene, help) : null;
        if (!list) return '-';
        var battler = list._battler || list._enemy;
        var state = list.item ? list.item() : null;
        if (!state || $dataStates[state.id] !== state) return '-';
        if (!battler.isStateAffected(state.id)) return '-';
        if (state.autoRemovalTiming === 0) return '-';
        var turns = battler._stateTurns[state.id];
        return turns === undefined ? '-' : String(Math.max(0, Math.ceil(turns)));
    }

    var _convert = Window_Help.prototype.convertEscapeCharacters;
    Window_Help.prototype.convertEscapeCharacters = function(text) {
        text = _convert.call(this, text);
        if (tag.test(text)) {
            text = text.replace(/\[Duration\]/gi, durationText(this));
        }
        return text;
    };

    // Redraw even when the text is unchanged, since the number may differ.
    var _setText = Window_Help.prototype.setText;
    Window_Help.prototype.setText = function(text) {
        var same = this._text === text;
        _setText.call(this, text);
        if (same && tag.test(text)) this.refresh();
    };

})();