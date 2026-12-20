//=============================================================================
// Andrew_CenterEnemyStatusNames.js
//=============================================================================

/*:
 * @plugindesc v1.00 Centers enemy names in their boxes on the Enemy Status
 * page added by ADRI_InBattleEnemyStatus.js.
 * @author Andrew
 *
 * @help
 * ============================================================================
 * Andrew_CenterEnemyStatusNames v1.00
 * ============================================================================
 * The enemy list on the Enemy Status page (ADRI_InBattleEnemyStatus.js)
 * draws each enemy name left aligned. This plugin draws each name centered
 * within its own box instead.
 *
 * No parameters, no plugin commands.
 *
 * Load order:
 *   Place this plugin BELOW ADRI_InBattleEnemyStatus.js (and below the YEP
 *   plugins). It does nothing if ADRI_InBattleEnemyStatus.js is not present.
 */

var Imported = Imported || {};
Imported.Andrew_CenterEnemyStatusNames = true;

(function() {

  // Window_EnemyBattleStatus is defined by ADRI_InBattleEnemyStatus.js, so
  // bail out quietly if that plugin is missing or loaded after this one.
  if (typeof Window_EnemyBattleStatus === 'undefined') return;

  Window_EnemyBattleStatus.prototype.drawItem = function(index) {
    var enemy = $gameTroop.aliveMembers()[index];
    if (!enemy) return;
    this.resetTextColor();
    var rect = this.itemRectForText(index);
    this.drawText(enemy.name(), rect.x, rect.y, rect.width, 'center');
  };

})();