//=============================================================================
// Andrew_AllyTurnOrderBorder.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_AllyTurnOrderBorder = true;

var Andrew = Andrew || {};
Andrew.AllyBorder = Andrew.AllyBorder || {};

/*:
 * @plugindesc v1.10 Green ally boxes in the YEP Turn Order Display, plus
 * name-based images for the second enemy.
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
 * Andrew_AllyTurnOrderBorder v1.10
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
 *
 * Second enemy image (v1.10): if the second enemy in the troop is named
 * "Marin's Slime", "Marin's Lasher", etc., its turn order box shows the
 * battler image of the matching database enemy (47-49, 51-58). Only the
 * turn order display changes.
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

  // Name of troop member #2 -> database enemy whose image is shown.
  var IMAGE_BY_NAME = {
    "Marin's Slime": 47,
    "Marin's Lasher": 48,
    "Marin's Rat": 49,
    "Marin's Ghost": 51,
    "Marin's Firefly": 52,
    "Marin's Bat": 53,
    "Marin's Cirrus": 54,
    "Marin's Hyena": 55,
    "Marin's Wisp": 56,
    "Marin's Calcite": 57,
    "Marin's Goblin": 58
  };

  function lookup(text) {
    var key = String(text || '').replace(/\u2019/g, "'").trim();
    return IMAGE_BY_NAME[key] || IMAGE_BY_NAME[key.replace(/\s+[A-Z]$/, '')] || 0;
  }

  // Database enemy to borrow the image from, or 0 for no change.
  function imageEnemyId(battler) {
    if (!battler || !battler.isEnemy()) return 0;
    if ($gameTroop.members()[1] !== battler) return 0;
    var id = lookup(battler.name()) || lookup(battler.originalName());
    return $dataEnemies[id] ? id : 0;
  }

  function applyImageHook() {
    if (typeof Window_TurnOrderIcon === 'undefined') return;
    if (Window_TurnOrderIcon.prototype._andrewImageHooked) return;
    Window_TurnOrderIcon.prototype._andrewImageHooked = true;

    var _bitmap = Game_Enemy.prototype.turnOrderDisplayBitmap;
    Game_Enemy.prototype.turnOrderDisplayBitmap = function() {
      var data = $dataEnemies[imageEnemyId(this)];
      if (!data) return _bitmap.call(this);
      if ($gameSystem.isSideView()) {
        return ImageManager.loadSvEnemy(data.battlerName, data.battlerHue);
      }
      return ImageManager.loadEnemy(data.battlerName, data.battlerHue);
    };

    // A <Turn Order Icon> on the original enemy must not hide the new image.
    var _icon = Game_Enemy.prototype.turnOrderDisplayIcon;
    Game_Enemy.prototype.turnOrderDisplayIcon = function() {
      return imageEnemyId(this) ? 0 : _icon.call(this);
    };

    var _isSV = Window_TurnOrderIcon.prototype.isUsingSVBattler;
    Window_TurnOrderIcon.prototype.isUsingSVBattler = function() {
      return imageEnemyId(this.battler()) ? false : _isSV.call(this);
    };

    // Redraw if the name (and so the image) changes mid-battle.
    var _updateBattler = Window_TurnOrderIcon.prototype.updateBattler;
    Window_TurnOrderIcon.prototype.updateBattler = function() {
      _updateBattler.call(this);
      var id = imageEnemyId(this.battler());
      if (this._andrewImageId === undefined) this._andrewImageId = id;
      if (this._andrewImageId !== id) {
        this._andrewImageId = id;
        this._requireRedraw = true;
      }
    };

    var _setup = Window_TurnOrderIcon.prototype.setup;
    Window_TurnOrderIcon.prototype.setup = function() {
      this._andrewImageId = imageEnemyId(this.battler());
      _setup.call(this);
    };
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
    applyImageHook();
    _Scene_Boot_start.call(this);
  };

})();