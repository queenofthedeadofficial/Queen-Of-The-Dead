//=============================================================================
// Andrew_AllyTurnOrderBorder.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_AllyTurnOrderBorder = true;

var Andrew = Andrew || {};
Andrew.AllyBorder = Andrew.AllyBorder || {};

/*:
 * @plugindesc v1.00 Draws the outline boxes of allies in the YEP Turn Order
 * Display in green.
 * @author Andrew
 *
 * @param Border Color
 * @desc Hex color of the ally border box (#rrggbb).
 * @default #0ed145
 *
 * @param Respect Notetag
 * @type boolean
 * @on Yes
 * @off No
 * @desc If Yes, actors with <Turn Order Border Color: x> keep that color.
 * @default false
 *
 * @help
 * ============================================================================
 * Andrew_AllyTurnOrderBorder v1.00
 * ============================================================================
 * Standalone. Recolors the box outlining each ally (actor) in
 * YEP_X_TurnOrderDisplay.js. Enemy borders are not touched.
 *
 * The hook is applied at Scene_Boot, so load order only needs to be below
 * YEP_X_TurnOrderDisplay.js in the plugin list if you also want the
 * notetag option to work (it reads the same data).
 *
 * The turn order display's own "Ally Border Color" parameter is ignored
 * while this plugin is on (unless Respect Notetag is Yes and the actor has
 * its own <Turn Order Border Color: x> notetag).
 */

(function() {

  // Self-detecting filename so PluginManager.parameters() always matches.
  var src = (document.currentScript && document.currentScript.src) || '';
  var name = decodeURIComponent(src.split('/').pop().replace(/\.js.*$/, ''));
  var params = PluginManager.parameters(name);
  if (!params || Object.keys(params).length === 0) {
    params = PluginManager.parameters('Andrew_AllyTurnOrderBorder');
  }

  var BORDER_COLOR = String(params['Border Color'] || '#0ed145').trim();
  var RESPECT_NOTETAG = String(params['Respect Notetag']).toLowerCase() === 'true';

  function hasOwnNotetag(actor) {
    var data = actor && actor.actor ? actor.actor() : null;
    if (!data || !data.note) return false;
    return /<(?:TURN ORDER BORDER COLOR):[ ]*\d+>/i.test(data.note);
  }

  function applyHook() {
    if (typeof Window_TurnOrderIcon === 'undefined') return;
    if (Window_TurnOrderIcon.prototype._andrewAllyBorderHooked) return;
    Window_TurnOrderIcon.prototype._andrewAllyBorderHooked = true;

    var _battlerBorderColor = Window_TurnOrderIcon.prototype.battlerBorderColor;
    Window_TurnOrderIcon.prototype.battlerBorderColor = function() {
      var battler = this.battler();
      if (battler && battler.isActor()) {
        if (RESPECT_NOTETAG && hasOwnNotetag(battler)) {
          return _battlerBorderColor.call(this);
        }
        return BORDER_COLOR;
      }
      return _battlerBorderColor.call(this);
    };
  }

  var _Scene_Boot_start = Scene_Boot.prototype.start;
  Scene_Boot.prototype.start = function() {
    applyHook();
    _Scene_Boot_start.call(this);
  };

})();