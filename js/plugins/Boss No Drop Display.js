//=============================================================================
// Andrew_NoBossDropDisplay.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_NoBossDropDisplay = true;

var Andrew = Andrew || {};
Andrew.NoBossDropDisplay = Andrew.NoBossDropDisplay || {};

/*:
 * @plugindesc v1.00 Skips YEP Victory Aftermath's drops window if an enemy
 * with <Boss> in its notebox was in the battle at any point.
 * @author Andrew
 *
 * @param Boss Notetag
 * @desc Enemy notetag (without the < >) that marks a boss.
 * Default: Boss
 * @default Boss
 *
 * @param Withhold Drops Too
 * @type boolean
 * @on Yes
 * @off No
 * @desc Also remove the item drops themselves (gold and EXP are
 * untouched) instead of only hiding the drops window.
 * @default false
 *
 * @help
 * ============================================================================
 * Andrew_NoBossDropDisplay v1.00
 * ============================================================================
 * Requires YEP_VictoryAftermath.js. Place this plugin BELOW it.
 *
 * If any enemy whose notebox contains <Boss> was part of the battle at any
 * point (alive, dead, spawned mid-battle, or transformed away from), the
 * Victory Aftermath's drops step is skipped entirely: the player goes straight
 * from the previous step to the end of the aftermath.
 *
 * Enemy notetag:
 *   <Boss>
 *
 * By default the items are still added to the party silently; only the
 * window is skipped. Turn on "Withhold Drops Too" to also discard the drops.
 * Gold and EXP are never touched.
 *
 * No plugin commands.
 */

(function() {
  'use strict';

  // Self-detect the filename so PluginManager.parameters() always matches.
  var fileName = 'Andrew_NoBossDropDisplay';
  var script = document.currentScript;
  if (script && script.src) {
    fileName = decodeURIComponent(
      script.src.split('?')[0].split('/').pop().replace(/\.js$/i, '')
    );
  }
  var params = PluginManager.parameters(fileName);
  var tagName = String(params['Boss Notetag'] || 'Boss').trim() || 'Boss';
  var withholdDrops = String(params['Withhold Drops Too']).trim().toLowerCase() === 'true';

  var tagRegex = new RegExp(
    '<\\s*' + tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*>', 'i'
  );

  var NBD = Andrew.NoBossDropDisplay;

  NBD.isBossData = function(data) {
    if (!data) return false;
    if (data._andrewIsBoss === undefined) {
      data._andrewIsBoss = tagRegex.test(data.note || '');
    }
    return data._andrewIsBoss;
  };

  NBD.markSeen = function(data) {
    if ($gameTroop && NBD.isBossData(data)) $gameTroop._andrewBossSeen = true;
  };

  NBD.scanTroop = function() {
    if (!$gameTroop || !$gameTroop._enemies) return;
    for (var i = 0; i < $gameTroop._enemies.length; i++) {
      var enemy = $gameTroop._enemies[i];
      if (enemy) NBD.markSeen(enemy.enemy());
    }
  };

  // Was a boss in this battle at any point?
  NBD.bossWasPresent = function() {
    if (!$gameTroop) return false;
    NBD.scanTroop(); // catches enemies spawned mid-battle (dead ones stay in the array)
    return !!$gameTroop._andrewBossSeen;
  };

  //---------------------------------------------------------------------------
  // Tracking: reset per battle, record initial troop, record transforms
  //---------------------------------------------------------------------------
  var _Game_Troop_setup = Game_Troop.prototype.setup;
  Game_Troop.prototype.setup = function(troopId) {
    this._andrewBossSeen = false;
    _Game_Troop_setup.call(this, troopId);
    NBD.scanTroop();
  };

  var _Game_Enemy_transform = Game_Enemy.prototype.transform;
  Game_Enemy.prototype.transform = function(enemyId) {
    NBD.markSeen(this.enemy());          // the form it is leaving
    _Game_Enemy_transform.call(this, enemyId);
    NBD.markSeen(this.enemy());          // the form it becomes
  };

  //---------------------------------------------------------------------------
  // Victory Aftermath patch
  //---------------------------------------------------------------------------
  if (!Imported.YEP_VictoryAftermath) {
    console.warn(fileName + ': YEP_VictoryAftermath.js not found above this plugin; nothing patched.');
    return;
  }

  if (typeof Scene_Battle.prototype.createVictoryDrop !== 'function' ||
      typeof Scene_Battle.prototype.processNextVictoryStep !== 'function') {
    console.warn(fileName + ': expected Scene_Battle createVictoryDrop/processNextVictoryStep not found; nothing patched.');
    return;
  }

  // Skip the drops step: advance straight to the next victory step instead of
  // building the drops window (same pattern Victory Aftermath's own extension
  // steps use when they have nothing to show).
  var _Scene_Battle_createVictoryDrop = Scene_Battle.prototype.createVictoryDrop;
  Scene_Battle.prototype.createVictoryDrop = function() {
    if (NBD.bossWasPresent()) {
      this.processNextVictoryStep();
      return;
    }
    _Scene_Battle_createVictoryDrop.call(this);
  };

  // Optional: also discard the item drops.
  var _BattleManager_makeRewards = BattleManager.makeRewards;
  BattleManager.makeRewards = function() {
    _BattleManager_makeRewards.call(this);
    if (withholdDrops && NBD.bossWasPresent() && this._rewards) {
      this._rewards.items = [];
    }
  };

})();