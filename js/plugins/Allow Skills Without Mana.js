//=============================================================================
// Andrew_SkipLowMPActors.js
//=============================================================================

/*:
 * @plugindesc v1.2.0 Allows queuing skills without MP in battle; displays message and skips turn on insufficient MP.
 * @author Andrew
 *
 * @help
 * In BATTLE: Skills without <Instant Cast> can be selected even with insufficient MP.
 * Selecting one opens a confirmation box. Yes selects the skill as usual. No (or
 * Cancel) returns to the skill list with the cursor on that skill.
 * At execution: If the actor has enough MP, the skill executes normally. If not, a message
 * displays ("X tried to use Y!" / "But X didn't have enough mana!") and the actor's turn
 * is skipped. <Instant Cast> skills behave normally and are unaffected.
 *
 * Out of BATTLE: Normal RPGMV cost enforcement applies. Skills require sufficient
 * MP, TP, and HP to be selectable.
 *
 * Placement: Load AFTER YEP_SkillCore, YEP_BattleEngineCore, YEP_InstantCast
 * and other plugins that change skills or skill selection.
 */

(function() {
    'use strict';

    // ============================================================
    // SINGLE SOURCE OF TRUTH - Battle-Specific MP Override
    // ============================================================
    Game_BattlerBase.prototype.skillPermission = function(skill) {
        if (!skill) return false;

        // --------------------------------------------------------
        // Hard rules (ONLY thing that truly disables a skill)
        // --------------------------------------------------------
        if (this.isSkillSealed(skill.id)) {
            return false;
        }
        if (this.isSkillTypeSealed(skill.stypeId)) {
            return false;
        }

        // --------------------------------------------------------
        // Out of battle: enforce normal RPGMV cost requirements
        // --------------------------------------------------------
        if (!$gameParty.inBattle()) {
            // Check HP, MP, TP costs normally
            if (this.hp <= 0) return false;
            if (this.mp < skill.mpCost) return false;
            if (this.tp < skill.tpCost) return false;
            return true;
        }

        // --------------------------------------------------------
        // In battle: flag Instant Cast but allow selection regardless
        // --------------------------------------------------------
        const instant = /<\s*Instant\s*Cast\s*>/i.test(skill.note || "");
        skill._isInstantCast = instant;

        return true; // Allow selection in battle even without MP
    };

    // ============================================================
    // OVERRIDE MV/YEP ENTRY POINTS
    // ============================================================

    // UI layer: use skillPermission for enabled/disabled state
    Window_SkillList.prototype.isEnabled = function(skill) {
        return this._actor ? this._actor.skillPermission(skill) : false;
    };

    // Core usability checks
    Game_BattlerBase.prototype.canUse = function(skill) {
        return this.skillPermission(skill);
    };

    Game_BattlerBase.prototype.meetsSkillConditions = function(skill) {
        return this.skillPermission(skill);
    };

    // Cost layer: always return true (enforcement happens at execution)
    Game_BattlerBase.prototype.canPaySkillCost = function(skill) {
        return true;
    };

    // ============================================================
    // Shared test, so the prompt and the enforcement always agree
    // ============================================================
    function isInstantSkill(skill) {
        return /<\s*Instant\s*Cast\s*>/i.test(skill.note || "");
    }

    function lacksMana(battler, skill) {
        return !isInstantSkill(skill) && battler.mp < battler.skillMpCost(skill);
    }

    // ============================================================
    // CONFIRMATION WINDOWS
    // ============================================================
    function Window_ManaWarning() {
        this.initialize.apply(this, arguments);
    }

    Window_ManaWarning.prototype = Object.create(Window_Base.prototype);
    Window_ManaWarning.prototype.constructor = Window_ManaWarning;

    // Bottom message box, 20 pixels taller than standard
    Window_ManaWarning.prototype.initialize = function() {
        var height = this.fittingHeight(4) + 20;
        Window_Base.prototype.initialize.call(this, 0, Graphics.boxHeight - height,
            Graphics.boxWidth, height);
        this.hide();
    };

    Window_ManaWarning.prototype.setup = function(actor, skill) {
        var width = this.contentsWidth();
        var y = Math.floor((this.contentsHeight() - this.lineHeight() * 2) / 2);
        this.contents.clear();
        this.drawText(actor.name() + ' currently does not have enough mana for ' +
            skill.name + '.', 0, y, width, 'center');
        this.drawText('Cast ' + skill.name + ' anyways?', 0,
            y + this.lineHeight(), width, 'center');
    };

    function Window_ManaChoice() {
        this.initialize.apply(this, arguments);
    }

    Window_ManaChoice.prototype = Object.create(Window_Command.prototype);
    Window_ManaChoice.prototype.constructor = Window_ManaChoice;

    Window_ManaChoice.prototype.initialize = function() {
        Window_Command.prototype.initialize.call(this, 0, 0);
        this.x = Graphics.boxWidth - this.width;
        this.hide();
        this.deactivate();
    };

    Window_ManaChoice.prototype.windowWidth = function() {
        return 160;
    };

    Window_ManaChoice.prototype.makeCommandList = function() {
        this.addCommand('Yes', 'ok');
        this.addCommand('No', 'cancel');
    };

    // "No" behaves exactly like pressing Cancel
    Window_ManaChoice.prototype.callOkHandler = function() {
        this.callHandler(this.currentSymbol());
    };

    // ============================================================
    // BATTLE SCENE HOOKS
    // ============================================================
    var _Scene_Battle_createAllWindows = Scene_Battle.prototype.createAllWindows;
    Scene_Battle.prototype.createAllWindows = function() {
        _Scene_Battle_createAllWindows.call(this);
        this._manaWarningWindow = new Window_ManaWarning();
        this._manaChoiceWindow = new Window_ManaChoice();
        this._manaChoiceWindow.y = this._manaWarningWindow.y - this._manaChoiceWindow.height;
        this._manaChoiceWindow.setHandler('ok', this.onManaChoiceYes.bind(this));
        this._manaChoiceWindow.setHandler('cancel', this.onManaChoiceNo.bind(this));
    };

    // Keeps battle input paused while the choice box is open
    var _Scene_Battle_isAnyInputWindowActive = Scene_Battle.prototype.isAnyInputWindowActive;
    Scene_Battle.prototype.isAnyInputWindowActive = function() {
        if (this._manaChoiceWindow && this._manaChoiceWindow.active) return true;
        return _Scene_Battle_isAnyInputWindowActive.call(this);
    };

    var _Scene_Battle_onSkillOk = Scene_Battle.prototype.onSkillOk;
    Scene_Battle.prototype.onSkillOk = function() {
        var actor = BattleManager.actor();
        var skill = this._skillWindow.item();
        if (actor && skill && lacksMana(actor, skill)) {
            this._manaWarningWindow.setup(actor, skill);
            // Re-adding moves the boxes above any scene-level overlays
            this.addChild(this._manaWarningWindow);
            this.addChild(this._manaChoiceWindow);
            this._manaWarningWindow.show();
            this._manaChoiceWindow.select(0);
            this._manaChoiceWindow.show();
            this._manaChoiceWindow.activate();
        } else {
            _Scene_Battle_onSkillOk.call(this);
        }
    };

    Scene_Battle.prototype.closeManaWindows = function() {
        this._manaWarningWindow.hide();
        this._manaChoiceWindow.hide();
        this._manaChoiceWindow.deactivate();
    };

    Scene_Battle.prototype.onManaChoiceYes = function() {
        this.closeManaWindows();
        _Scene_Battle_onSkillOk.call(this);
    };

    Scene_Battle.prototype.onManaChoiceNo = function() {
        this.closeManaWindows();
        this._skillWindow.activate(); // cursor is still on the same skill
    };

    // ============================================================
    // ENFORCEMENT: Add state 93 if MP insufficient to prevent action
    // ============================================================
    var _BattleManager_startAction = BattleManager.startAction;
    BattleManager.startAction = function() {
        if (this._subject && this._subject.currentAction()) {
            var action = this._subject.currentAction();
            var item = action.item();
            
            // Check if skill lacks MP before action starts
            if (action.isSkill() && item) {
                if (lacksMana(this._subject, item)) {
                    // Add to battle log
                    BattleManager._logWindow.addText(this._subject.name() + ' tried to use ' + item.name + '!');
                    BattleManager._logWindow.addText('But ' + this._subject.name() + ' didn\'t have enough mana!');
                    // Make log window transparent
                    BattleManager._logWindow.setBackgroundType(2);
                    BattleManager._logWindow.open();
                    // Keep log window open for extended time (120 frames ~= 3 seconds)
                    BattleManager._logWindow._waitCount = 120;
                    // Add state 93 to prevent action
                    this._subject.addState(93);
                    return;
                }
            }
        }
        
        return _BattleManager_startAction.call(this);
    };

})();