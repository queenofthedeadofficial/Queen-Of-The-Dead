/*:
 * @plugindesc v4.1 Context-Safe Auto-Battle Macro System (MV + YEP stable)
 * @author Revised
 */

(function() {

  'use strict';

  var DEFAULT_ATTACK_SKILL_ID = 1;

  // ================================================================
  // CONTEXT STACK (SAFE ACCESSOR - NO BOOT CRASHES)
  // ================================================================
  function getContextStack() {
    $gameTemp._macroContext = $gameTemp._macroContext || [];
    return $gameTemp._macroContext;
  }

  function pushContext(type) {
    getContextStack().push(type);
  }

  function popContext() {
    getContextStack().pop();
  }

  function currentContext() {
    var c = getContextStack();
    return c.length > 0 ? c[c.length - 1] : 'root';
  }

  function isDerivedContext() {
    return currentContext() !== 'root';
  }

  // ================================================================
  // SYSTEM INIT
  // ================================================================
  var _Game_System_initialize = Game_System.prototype.initialize;

  Game_System.prototype.initialize = function() {
    _Game_System_initialize.call(this);
    this._actorMacros = this._actorMacros || {};
  };

  // ================================================================
  // VALIDATION
  // ================================================================
  function isAutoBattleAvailable() {
    if (!$gameSystem || !$gameSystem._actorMacros) return false;

    var members = $gameParty.battleMembers();
    var macros = $gameSystem._actorMacros;

    for (var i = 0; i < members.length; i++) {

      var actor = members[i];
      if (!actor || !actor.isAlive()) continue;

      var macro = macros[actor.actorId()];
      if (!macro || typeof macro !== 'object') return false;

      if (macro.type === 'skill') {
        if (!$dataSkills[macro.id]) return false;
      } else if (macro.type === 'item') {
        if (!$dataItems[macro.id]) return false;
      } else {
        return false;
      }
    }

    return true;
  }

  // ================================================================
  // BOOTSTRAP
  // ================================================================
  var _BattleManager_start = BattleManager.start;

  BattleManager.start = function() {
    _BattleManager_start.call(this);

    $gameSystem._actorMacros = $gameSystem._actorMacros || {};

    var members = $gameParty.battleMembers();
    for (var i = 0; i < members.length; i++) {
      var actor = members[i];

      if (!$gameSystem._actorMacros[actor.actorId()]) {
        $gameSystem._actorMacros[actor.actorId()] = {
          type: 'skill',
          id: DEFAULT_ATTACK_SKILL_ID
        };
      }
    }
  };

  // ================================================================
  // SKILL RECORDING (ROOT ONLY)
  // ================================================================
  var _Game_Action_setSkill = Game_Action.prototype.setSkill;

  Game_Action.prototype.setSkill = function(skillId) {

    _Game_Action_setSkill.call(this, skillId);

    var subject = this.subject && this.subject();
    if (!subject || !subject.isActor()) return this;

    // ignore derived actions (Skill 58 item flow)
    if (isDerivedContext()) return this;

    $gameSystem._actorMacros = $gameSystem._actorMacros || {};

    $gameSystem._actorMacros[subject.actorId()] = {
      type: 'skill',
      id: skillId
    };

    return this;
  };

  // ================================================================
  // ITEM RECORDING (ROOT ONLY)
  // ================================================================
  var _Game_Action_setItem = Game_Action.prototype.setItem;

  Game_Action.prototype.setItem = function(itemId) {

    _Game_Action_setItem.call(this, itemId);

    var subject = this.subject && this.subject();
    if (!subject || !subject.isActor()) return this;

    // ignore derived item flow (Skill 58 chain)
    if (isDerivedContext()) return this;

    $gameSystem._actorMacros = $gameSystem._actorMacros || {};

    $gameSystem._actorMacros[subject.actorId()] = {
      type: 'item',
      id: itemId
    };

    return this;
  };

  // ================================================================
  // SKILL 58 HOOK (SAFE CONTEXT MARKING ONLY)
  // ================================================================
  var _Game_Action_apply = Game_Action.prototype.apply;

  Game_Action.prototype.apply = function(target) {

    _Game_Action_apply.call(this, target);

    var subject = this.subject && this.subject();
    if (!subject || !subject.isActor()) return;

    if (subject.actorId() === 2) {

      var item = this.item();

      if (DataManager.isSkill(item) && item.id === 58) {

        $gameSystem._actorMacros = $gameSystem._actorMacros || {};

        // lock macro at Skill 58
        $gameSystem._actorMacros[2] = {
          type: 'skill',
          id: 58
        };

        // mark derived context (item menu that follows)
        pushContext('derived');
      }
    }
  };

  // ================================================================
  // RESET CONTEXT AT TURN END
  // ================================================================
  var _BattleManager_endTurn = BattleManager.endTurn;

  BattleManager.endTurn = function() {
    _BattleManager_endTurn.call(this);

    $gameTemp._macroContext = [];
  };

  // ================================================================
  // APPLY MACROS
  // ================================================================
  function applyAutoBattleActions() {

    var members = $gameParty.battleMembers();
    var macros  = $gameSystem._actorMacros || {};

    for (var i = 0; i < members.length; i++) {

      var actor = members[i];

      if (!actor.isAlive() || !actor.isAppeared()) continue;

      var macro = macros[actor.actorId()];
      var action = new Game_Action(actor);

      if (macro && macro.type === 'item' && $dataItems[macro.id]) {
        action.setItem(macro.id);

      } else if (macro && macro.type === 'skill' && $dataSkills[macro.id]) {
        action.setSkill(macro.id);

      } else {
        action.setSkill(DEFAULT_ATTACK_SKILL_ID);
      }

      actor.clearActions();
      actor._actions = [action];
      actor.setActionState('waiting');
    }
  }

  // ================================================================
  // COMMAND HANDLER
  // ================================================================
  Scene_Battle.prototype.commandAutoBattle = function() {

    applyAutoBattleActions();

    if (this._partyCommandWindow) {
      this._partyCommandWindow.deactivate();
      this._partyCommandWindow.close();
    }
    if (this._actorCommandWindow) {
      this._actorCommandWindow.deactivate();
      this._actorCommandWindow.close();
    }
    if (this._skillWindow) this._skillWindow.close();
    if (this._itemWindow) this._itemWindow.close();

    BattleManager._inputting = false;
    BattleManager.startTurn();
  };

  // ================================================================
  // UI INJECTION (SAFE MV PATTERN)
  // ================================================================
  var _Window_PartyCommand_makeCommandList =
    Window_PartyCommand.prototype.makeCommandList;

  Window_PartyCommand.prototype.makeCommandList = function() {
    _Window_PartyCommand_makeCommandList.call(this);

    this.addCommand(
      'Auto-Battle',
      'autoBattle',
      isAutoBattleAvailable()
    );
  };

  var _Scene_Battle_createPartyCommandWindow =
    Scene_Battle.prototype.createPartyCommandWindow;

  Scene_Battle.prototype.createPartyCommandWindow = function() {
    _Scene_Battle_createPartyCommandWindow.call(this);

    if (this._partyCommandWindow) {
      this._partyCommandWindow.setHandler(
        'autoBattle',
        this.commandAutoBattle.bind(this)
      );
    }
  };

  var _Window_PartyCommand_setup = Window_PartyCommand.prototype.setup;

  Window_PartyCommand.prototype.setup = function() {
    _Window_PartyCommand_setup.call(this);

    this.clearCommandList();
    this.makeCommandList();
    this.refresh();
  };

  Window_PartyCommand.prototype.clearCommandList = function() {
    this._list = [];
  };

})();