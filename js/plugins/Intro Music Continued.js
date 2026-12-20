//=============================================================================
// Intro Music Continued.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_HoldTitleBgm = true;

var Andrew = Andrew || {};
Andrew.HoldTitleBgm = Andrew.HoldTitleBgm || {};

//=============================================================================
 /*:
 * @plugindesc v1.02 Keeps the title screen BGM playing after New Game is
 * selected, until a chosen switch is turned ON.
 * @author Andrew
 *
 * @param Switch ID
 * @type switch
 * @desc The switch that ends the held title music when turned ON.
 * @default 608
 *
 * @param Fade Out Time
 * @type number
 * @min 0
 * @desc Seconds to fade out the BGM when the switch turns ON.
 * Use 0 for an instant stop.
 * @default 2
 *
 * @param Block Map Autoplay
 * @type boolean
 * @on Yes
 * @off No
 * @desc Block "Autoplay BGM" on maps while the title music is held?
 * (Autoplay BGS is still allowed.)
 * @default true
 *
 * @help
 * Keeps the title BGM playing through New Game until the chosen switch
 * (default 608) is turned ON, then fades it out.
 * No plugin commands.
 */
//=============================================================================

(function() {

  var params = PluginManager.parameters('Intro Music Continued');
  var switchId = Number(params['Switch ID'] || 608);
  var fadeTime = Number(params['Fade Out Time'] || 0);
  var blockAutoplay = String(params['Block Map Autoplay'] || 'true') === 'true';

  Andrew.HoldTitleBgm.active = false;

  Andrew.HoldTitleBgm.isHolding = function() {
    if (!this.active) return false;
    return !($gameSwitches && $gameSwitches.value(switchId));
  };

  // Reset the hold whenever the title screen loads
  var _Scene_Title_create = Scene_Title.prototype.create;
  Scene_Title.prototype.create = function() {
    Andrew.HoldTitleBgm.active = false;
    _Scene_Title_create.call(this);
  };

  // Flag the hold when New Game is chosen
  var _Scene_Title_commandNewGame = Scene_Title.prototype.commandNewGame;
  Scene_Title.prototype.commandNewGame = function() {
    Andrew.HoldTitleBgm.active = true;
    _Scene_Title_commandNewGame.call(this);
  };

  // Block BGM fade/stop at the audio level while holding (logs the caller)
  ['fadeOutBgm', 'stopBgm'].forEach(function(name) {
    var prev = AudioManager[name];
    AudioManager[name] = function() {
      if (Andrew.HoldTitleBgm.isHolding()) {
        console.log('[HoldTitleBgm] ' + name + ' blocked', new Error().stack);
        return;
      }
      prev.apply(this, arguments);
    };
  });

  // Block stopAll too (keeps BGM, still stops BGS/ME/SE)
  var _AudioManager_stopAll = AudioManager.stopAll;
  AudioManager.stopAll = function() {
    if (Andrew.HoldTitleBgm.isHolding()) {
      console.log('[HoldTitleBgm] stopAll blocked', new Error().stack);
      this.stopBgs();
      this.stopMe();
      this.stopSe();
      return;
    }
    _AudioManager_stopAll.call(this);
  };

  // Stop map autoplay BGM from replacing the held music
  var _Game_Map_autoplay = Game_Map.prototype.autoplay;
  Game_Map.prototype.autoplay = function() {
    if (blockAutoplay && Andrew.HoldTitleBgm.isHolding()) {
      if ($dataMap.autoplayBgs) AudioManager.playBgs($dataMap.bgs);
      return;
    }
    _Game_Map_autoplay.call(this);
  };

  // End the hold and fade out when the switch turns ON
  var _Game_Switches_setValue = Game_Switches.prototype.setValue;
  Game_Switches.prototype.setValue = function(id, value) {
    _Game_Switches_setValue.call(this, id, value);
    if (id === switchId && value && Andrew.HoldTitleBgm.active) {
      Andrew.HoldTitleBgm.active = false;
      if (fadeTime > 0) {
        AudioManager.fadeOutBgm(fadeTime);
      } else {
        AudioManager.stopBgm();
      }
    }
  };

})();