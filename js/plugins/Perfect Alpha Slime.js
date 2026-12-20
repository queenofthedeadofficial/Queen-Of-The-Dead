(function() {
  'use strict';

  var TARGET_SWITCH = 526;
  var SKILL_LIST = [1, 205, 214, 215, 216, 217];
  var STATE_ID = 4;

  function triggerSwitch() {
    $gameSwitches.setValue(TARGET_SWITCH, false);
  }

  // Skill / item / attack damage
  var _Game_Action_executeHpDamage = Game_Action.prototype.executeHpDamage;
  Game_Action.prototype.executeHpDamage = function(target, value) {
    _Game_Action_executeHpDamage.call(this, target, value);

    // Use actual result after mitigation
    if (!target || !target.result || target.result().hpDamage <= 0) return;

    var item = this.item();

    // If it's a normal attack, treat it as an attack hit
    var isAttackHit = this.isAttack();
    var isSkillHit = item && DataManager.isSkill(item) && SKILL_LIST.includes(item.id);

    if (isAttackHit || isSkillHit) {
      // Trigger for both actors and enemies (remove actor-only restriction)
      triggerSwitch();
    }
  };

  // State slip damage (regen system)
  var _Game_Battler_regenerateHp = Game_Battler.prototype.regenerateHp;
  Game_Battler.prototype.regenerateHp = function() {
    var before = this.hp;
    _Game_Battler_regenerateHp.call(this);
    var diff = before - this.hp;
    if (diff > 0 && this.isStateAffected(STATE_ID)) {
      // Only trigger for actors if that's intended; change if you want enemies too
      if (this.isActor()) triggerSwitch();
    }
  };

})();
