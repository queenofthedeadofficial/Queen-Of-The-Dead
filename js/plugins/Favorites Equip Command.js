//=============================================================================
// Andrew_EquipExtraCommand.js
//=============================================================================
// v1.00 - Initial release.
// v1.01 - Choosing the new command now swaps the command list for a sub-list
//         (Favorites / Register / Back). OK on Back, or the back button, returns
//         to the normal list with the cursor on the new command.
// v1.02 - Register now runs a common event (default 123) inside the equip scene
//         with its own interpreter, so the equip menu stays open. Event messages,
//         choices etc. work via message windows added to the scene.
// v1.03 - Gear sets. A plugin command stores an actor plus everything they wear
//         as a set. Favorites opens a list of "Set 1", "Set 2", ... with Back
//         below them. With the cursor on a set, the equip scene previews that
//         character wearing that gear and the compare window shows the stat
//         changes. Back / the back button returns to Favorites/Register/Back.
// v1.04 - Name prompt. A plugin command opens MV's name input windows (up to 8
//         characters by default) inside the equip scene to rename the most
//         recently created set. Named sets show their name in the Favorites list.
// v1.05 - Debug Log parameter: prints each plugin command the event runs and each
//         step of the name prompt to the console (F8). Errors opening the prompt
//         are now logged with their stack and no longer abort the whole event.
// v1.06 - Confirming the name prompt no longer removes its windows in the middle
//         of the window layer's own update loop: they are hidden at once and
//         removed right after the layer has finished updating, and the event
//         resumes on the next frame.
//         The end-of-event refresh is now guarded step by step, and Debug Log
//         traces the first frames after the event ends.
// v1.07 - OK on a gear set opens a second command window (Equip / Delete / Back),
//         the same size as the command window and attached to its right. Cancel
//         or Back closes it and returns the cursor to the set list. Equip and
//         Delete don't do anything yet.
// v1.08 - The Equip / Delete window now works. Cursor on Equip / Delete shows a
//         help text in the top window. OK on Equip equips the set from the party
//         inventory (slots whose saved gear isn't in the inventory are left
//         alone). OK on Delete runs a common event (default 310) inside the
//         equip scene. The last chosen Favorite is remembered: <RecentFavorite>
//         in message text becomes its name, and the plugin command
//         ClearRecentFavorite deletes that Favorite's data.
// v1.09 - OK on Equip always plays the equip sound, even when nothing needed
//         changing (it used to play the buzzer then), so each press is audible.
// v1.10 - The sub-list's first option is now "Saved Sets" (was "Favorites") and is
//         grayed out and can't be chosen while there are no saved sets. Its
//         parameters were renamed Saved Sets Text / Saved Sets Script, so their
//         values in the Plugin Manager start from the new defaults.
// v1.11 - Debug Log now reports, each time the sub-list is built, how many saved
//         sets there are and whether Saved Sets is enabled.
//=============================================================================

/*:
 * @plugindesc v1.11 Equip scene command after Equip: Saved Sets (stored gear sets with live preview) / Register / Back.
 * @author Andrew
 *
 * @param Command Name
 * @type string
 * @desc Text shown for the new command in the normal command list.
 * @default Option
 *
 * @param Command Symbol
 * @type string
 * @desc Internal symbol for the command. Only change this if it clashes with another plugin.
 * @default andrewExtra
 *
 * @param Help Text
 * @type string
 * @desc Optional. Shown in the help window while the cursor is on the new command. Leave empty for none.
 * @default
 *
 * @param Enabled Switch ID
 * @type number
 * @min 0
 * @max 9999
 * @desc Game switch that must be ON for the command to be selectable (it is grayed out otherwise). 0 = always enabled.
 * @default 0
 *
 * @param Script On OK
 * @type string
 * @desc Optional JavaScript run when the new command is chosen, just before the sub-list opens. "scene" is the equip scene, "actor" the current actor.
 * @default
 *
 * @param ---Sub List---
 * @default
 *
 * @param Saved Sets Text
 * @parent ---Sub List---
 * @type string
 * @desc Text of the first sub-list option. It is grayed out while there are no saved sets.
 * @default Saved Sets
 *
 * @param Register Text
 * @parent ---Sub List---
 * @type string
 * @desc Text of the second sub-list option.
 * @default Register
 *
 * @param Back Text
 * @parent ---Sub List---
 * @type string
 * @desc Text of the Back option (used in the sub-list and below the gear sets).
 * @default Back
 *
 * @param Saved Sets Script
 * @parent ---Sub List---
 * @type string
 * @desc Optional JavaScript run when Saved Sets is chosen, just before the gear set list opens. "scene" is the equip scene, "actor" the current actor.
 * @default
 *
 * @param Register Script
 * @parent ---Sub List---
 * @type string
 * @desc Optional JavaScript run when Register is chosen. "scene" is the equip scene, "actor" the current actor.
 * @default
 *
 * @param Register Common Event ID
 * @parent ---Sub List---
 * @type number
 * @min 0
 * @max 9999
 * @desc Common event run when Register is chosen, while the equip menu stays open. 0 = none.
 * @default 123
 *
 * @param Show Messages In Event
 * @parent ---Sub List---
 * @type boolean
 * @on Yes
 * @off No
 * @desc Adds message windows to the equip scene so the common event can use Show Text, Show Choices, Input Number, etc.
 * @default true
 *
 * @param ---Gear Sets---
 * @default
 *
 * @param Set Text
 * @parent ---Gear Sets---
 * @type string
 * @desc Label for each stored set. The set number is added after it ("Set" becomes "Set 1", "Set 2", ...).
 * @default Set
 *
 * @param Store Plugin Command
 * @parent ---Gear Sets---
 * @type string
 * @desc Name of the plugin command that stores a gear set. Not case sensitive.
 * @default StoreEquipSet
 *
 * @param Rename Plugin Command
 * @parent ---Gear Sets---
 * @type string
 * @desc Name of the plugin command that opens the name prompt for the most recently created set. Not case sensitive.
 * @default NameEquipSet
 *
 * @param Max Name Length
 * @parent ---Gear Sets---
 * @type number
 * @min 1
 * @max 16
 * @desc Most characters the player can enter in the name prompt.
 * @default 8
 *
 * @param Equip Text
 * @parent ---Gear Sets---
 * @type string
 * @desc Text of the Equip option in the window that opens when a set is chosen.
 * @default Equip
 *
 * @param Delete Text
 * @parent ---Gear Sets---
 * @type string
 * @desc Text of the Delete option in the window that opens when a set is chosen.
 * @default Delete
 *
 * @param Equip Help Text
 * @parent ---Gear Sets---
 * @type string
 * @desc Shown in the top window while the cursor is on Equip in the set's Equip / Delete / Back window. Can contain <RecentFavorite>.
 * @default Equip this Favorite armor set from your inventory.
 *
 * @param Delete Help Text
 * @parent ---Gear Sets---
 * @type string
 * @desc Shown in the top window while the cursor is on Delete in the set's Equip / Delete / Back window. Can contain <RecentFavorite>.
 * @default Deleted the Favorite armor set from Favorites.
 *
 * @param Delete Common Event ID
 * @parent ---Gear Sets---
 * @type number
 * @min 0
 * @max 9999
 * @desc Common event run (inside the equip scene) when OK is used on Delete. 0 = none.
 * @default 310
 *
 * @param Unequip Empty Slots
 * @parent ---Gear Sets---
 * @type boolean
 * @on Unequip
 * @off Leave alone
 * @desc When equipping a set, should a slot that was EMPTY when the set was stored be emptied? (Slots whose gear isn't in the inventory are always left alone.)
 * @default true
 *
 * @param Clear Recent Plugin Command
 * @parent ---Gear Sets---
 * @type string
 * @desc Name of the plugin command that deletes the most recently chosen Favorite. Not case sensitive.
 * @default ClearRecentFavorite
 *
 * @param Debug Log
 * @type boolean
 * @on Log to console
 * @off Off
 * @desc Prints plugin command and name prompt activity to the console (F8 while testing) to help diagnose problems.
 * @default false
 *
 * @help
 * ============================================================================
 * Andrew_EquipExtraCommand
 * ============================================================================
 * Adds one command to the equip scene's command window, placed directly after
 * Equip (so it sits between Equip and Clear):
 *
 *   Equip
 *   <your command>
 *   Clear
 *   Finish
 *
 * Choosing it with OK swaps the whole command list for a short sub-list:
 *
 *   Saved Sets
 *   Register
 *   Back
 *
 * Saved Sets is grayed out (and gives the buzzer if chosen) while no gear sets
 * have been stored. It becomes available as soon as one is stored, and grays out
 * again if the last one is deleted.
 *
 * OK on Back, or the back/cancel button anywhere in the sub-list, returns to
 * the normal list (Equip / <your command> / Clear / Finish) with the cursor
 * on your command. Finish and the equip scene's normal back-out are unchanged
 * in the normal list.
 *
 * ---- Storing a gear set ----
 * Plugin command (case insensitive, name configurable):
 *
 *   StoreEquipSet            stores the actor currently shown in the equip
 *                            scene (use this from the Register common event)
 *   StoreEquipSet 3          stores actor 3 (database ID); works anywhere
 *
 * It stores which actor it is and what every one of that actor's equipment
 * slots holds (empty slots included), and adds it as the next set. Sets are
 * saved with the game. Storing the same gear twice makes two sets.
 *
 * ---- Naming a set ----
 * Plugin command (case insensitive, name configurable):
 *
 *   NameEquipSet
 *
 * Opens a name prompt, the same windows as the Name Input Processing event
 * command (a face, underlined letter slots and the character grid), for the
 * MOST RECENTLY CREATED set. The player can enter up to 8 characters (Max Name
 * Length). The face shown is the set's actor. OK in the grid adds a letter,
 * Cancel deletes one, and choosing OK in the grid confirms. An empty name can't
 * be confirmed. The event waits until the player confirms, then carries on.
 * The set then shows that name in the Saved Sets list instead of "Set N".
 *
 * Typical use inside the Register common event:
 *
 *   Plugin Command: StoreEquipSet
 *   Plugin Command: NameEquipSet
 *
 * If the prompt doesn't appear, set Debug Log to true, press F8 to open the
 * console and run the event again. The log shows every plugin command the event
 * runs (exactly as it was typed), whether the set was stored, and each step of
 * opening the prompt. Any error is printed in red.
 *
 * NameEquipSet only works while the equip scene is open (it uses windows added
 * to that scene, so the scene, its lists and the rest of the event stay as
 * they are). If there are no sets yet it logs an error to the console (F8) and
 * does nothing.
 *
 * ---- Saved Sets ----
 * OK on Saved Sets opens a list of the stored sets, named "Set 1", "Set 2", ...
 * (or the name the player gave it) in the order they were stored, with Back
 * below all of them. (With no sets the option can't be chosen at all, so the
 * list never opens empty, except when its last set is deleted while it is open:
 * then only Back is shown.)
 *
 * While the cursor is on a set, the equip scene previews it:
 *   - the top status window shows that character wearing the set's gear,
 *   - the equipment slot list shows what the set holds,
 *   - the lower-right compare window shows the stat changes (current gear to
 *     the set's gear), exactly like hovering over a piece of equipment.
 * Nothing is actually equipped. Moving the cursor to Back, leaving the list,
 * or changing actor with LB/RB / PgUp/PgDn puts the normal display back.
 *
 * OK on Back, or the back button, returns to the Saved Sets / Register / Back
 * list with the cursor on Saved Sets.
 *
 * OK on a set (any entry except Back) opens a second command window right
 * beside the list, attached to its right edge and exactly the same size and
 * text alignment:
 *
 *   Equip
 *   Delete
 *   Back
 *
 * It sits on top of the status window while it is open. The set list keeps its
 * cursor on the chosen set, and the preview stays showing. The cancel/back
 * button, or OK on Back, closes the window and puts the cursor back on the set
 * list.
 *
 * The top window shows a help text for the option under the cursor:
 *   Equip  -> Equip Help Text  ("Equip this Favorite armor set from your inventory.")
 *   Delete -> Delete Help Text ("Deleted the Favorite armor set from Favorites.")
 * (both are parameters; the same <RecentFavorite> code described below works in them).
 *
 * OK on Equip equips that set's actor with the saved gear, taking it from the
 * party's INVENTORY. For each slot:
 *   - gear that is in the inventory is equipped (the old piece goes back to the
 *     inventory), as long as the actor is allowed to wear it in that slot;
 *   - gear that is not in the inventory (sold, used up, or worn by someone else)
 *     leaves that slot unchanged;
 *   - a slot that was empty when the set was stored is emptied (the item goes
 *     back to the inventory), unless Unequip Empty Slots is turned off;
 *   - a slot the actor can't currently change (locked or sealed) is skipped.
 * Equipped gear that is already right is left alone. The equip sound plays on
 * every press, even if nothing needed changing. The window stays open afterwards.
 *
 * OK on Delete runs common event 310 (Delete Common Event ID) right inside the
 * equip scene, the same way Register's event runs (see below), so the menu
 * stays open. Delete itself does not remove the set: have the event do it with
 * the ClearRecentFavorite plugin command. When the event ends, if the set is
 * gone the window closes and the cursor returns to the set list; otherwise
 * the Equip / Delete / Back window is usable again.
 *
 * ---- The most recent Favorite ----
 * Every time OK is used on a set in the Saved Sets list (not Back), that set's
 * name is remembered ("Set 3", or the name the player gave it). It is kept in
 * the save data.
 *
 *   <RecentFavorite>      in any message text (Show Text, choices, help texts...)
 *                         is replaced by that name. Not case sensitive.
 *   ClearRecentFavorite   plugin command: deletes the data of that set (it
 *                         disappears from the Saved Sets list and the sets after it move
 *                         up one number). It does nothing if there is no recent
 *                         Favorite or it was already deleted, so running it twice
 *                         can't delete a second set. The remembered NAME is kept
 *                         until a different set is chosen, so the event can show
 *                         "<RecentFavorite>" either before or after clearing.
 *
 * Example common event 310:
 *   Show Text: "<RecentFavorite> has been deleted from Favorites."
 *   Plugin Command: ClearRecentFavorite
 *
 * The preview applies the set to a copy of the actor, so it respects the
 * actor's current class and equip rules; if a piece can't be worn by that
 * actor any more it simply shows as empty.
 *
 * ---- Register runs a common event ----
 * Choosing Register runs the common event set in Register Common Event ID
 * (default 123) right inside the equip scene, so the equip menu stays open
 * and visible behind it. The command list is locked while the event runs and
 * becomes usable again when it finishes. The status, slot, item and compare
 * windows are refreshed afterwards, so changes the event made (equipment,
 * items, variables, switches) show up straight away. Register Script, if set,
 * runs first.
 *
 * The event is run by its own interpreter, not the map's, so it behaves like
 * an event run from the menu:
 *   Works: Control Switches / Variables / Self Switches (self switches need an
 *          event), Conditional Branch, Loop, Wait, Change Gold / Items /
 *          Weapons / Armor, Change Equipment, Recover All, Play SE/ME, Script,
 *          Plugin Commands (including StoreEquipSet), calling other common
 *          events, and (with Show Messages In Event on) Show Text, Show
 *          Choices, Input Number, Select Item and Show Scrolling Text.
 *   Avoid: anything that needs the map or another scene, such as Transfer
 *          Player, Set Movement Route with "Wait for Completion" (nothing is
 *          moving the character, so it would wait forever), Battle Processing,
 *          Shop Processing and screen effects. Because the interpreter can't
 *          tell, an event that waits forever will leave the command list
 *          locked.
 *
 * ---- Scripts ----
 * Script On OK, Saved Sets Script and Register Script are optional JavaScript.
 * Inside a script, "scene" is the equip scene and "actor" is the actor being
 * shown, for example:
 *
 *   $gameSwitches.setValue(10, true);
 *   scene.actor().recoverAll();
 *
 * If a script throws an error it is logged to the console (F8) and the scene
 * carries on.
 *
 * LB/RB and PgUp/PgDn still change actor while the sub-list or set list is
 * showing; the list stays open for the new actor.
 *
 * Help Text appears in the help window while the cursor is on the new command,
 * and Enabled Switch ID grays it out unless that switch is ON.
 *
 * The command window shows 4 rows by default in YEP_EquipCore. Equip, the new
 * command, Clear and Finish fill exactly 4. If you also show Optimize or other
 * commands the normal list will scroll, and so will the set list once it has
 * more than a few sets.
 *
 * Plugin Manager: place this BELOW YEP_EquipCore (and below any plugin that
 * removes or reorders equip commands). It is standalone.
 *
 * The plugin file may be renamed freely; it detects its own file name when
 * reading parameters.
 */

var Andrew = Andrew || {};
Andrew.EquipExtraCommand = Andrew.EquipExtraCommand || {};

(function() {
    'use strict';

    //-------------------------------------------------------------------------
    // Parameters (self-detecting filename)
    //-------------------------------------------------------------------------
    var scriptSrc = document.currentScript && document.currentScript.src;
    var pluginName = scriptSrc
        ? decodeURIComponent(scriptSrc.split('/').pop()).replace(/\.js$/i, '')
        : 'Andrew_EquipExtraCommand';
    var raw = PluginManager.parameters(pluginName);

    function num(value, fallback) {
        if (value === undefined || value === null || String(value).trim() === '') return fallback;
        var n = Number(value);
        return isFinite(n) ? n : fallback;
    }
    function str(value, fallback) {
        return (value === undefined || value === null) ? fallback : String(value);
    }

    var P = {
        name:            str(raw['Command Name'], 'Option'),
        symbol:          str(raw['Command Symbol'], 'andrewExtra').trim() || 'andrewExtra',
        helpText:        str(raw['Help Text'], ''),
        switchId:        Math.max(0, num(raw['Enabled Switch ID'], 0)),
        script:          str(raw['Script On OK'], ''),
        favoritesText:   str(raw['Saved Sets Text'], 'Saved Sets'),
        registerText:    str(raw['Register Text'], 'Register'),
        backText:        str(raw['Back Text'], 'Back'),
        favoritesScript: str(raw['Saved Sets Script'], ''),
        registerScript:  str(raw['Register Script'], ''),
        registerEventId: Math.max(0, num(raw['Register Common Event ID'], 123)),
        eventMessages:   String(raw['Show Messages In Event']).trim().toLowerCase() !== 'false',
        setText:         str(raw['Set Text'], 'Set'),
        storeCommand:    str(raw['Store Plugin Command'], 'StoreEquipSet').trim() || 'StoreEquipSet',
        renameCommand:   str(raw['Rename Plugin Command'], 'NameEquipSet').trim() || 'NameEquipSet',
        nameMaxLength:   Math.max(1, num(raw['Max Name Length'], 8)),
        setEquipText:    str(raw['Equip Text'], 'Equip'),
        setDeleteText:   str(raw['Delete Text'], 'Delete'),
        equipHelpText:   str(raw['Equip Help Text'], 'Equip this Favorite armor set from your inventory.'),
        deleteHelpText:  str(raw['Delete Help Text'], 'Deleted the Favorite armor set from Favorites.'),
        deleteEventId:   Math.max(0, num(raw['Delete Common Event ID'], 310)),
        unequipEmpty:    String(raw['Unequip Empty Slots']).trim().toLowerCase() !== 'false',
        clearRecentCommand: str(raw['Clear Recent Plugin Command'], 'ClearRecentFavorite').trim() || 'ClearRecentFavorite',
        debug:           String(raw['Debug Log']).trim().toLowerCase() === 'true'
    };
    // Symbols for the sub-list and set-list commands (prefixed so they can't clash).
    P.favoritesSymbol = P.symbol + 'Favorites';
    P.registerSymbol  = P.symbol + 'Register';
    P.backSymbol      = P.symbol + 'Back';
    P.setSymbol       = P.symbol + 'Set';
    P.setBackSymbol   = P.symbol + 'SetBack';
    // Symbols for the Equip / Delete / Back window that opens on a set.
    P.setEquipSymbol        = P.symbol + 'SetEquip';
    P.setDeleteSymbol       = P.symbol + 'SetDelete';
    P.setActionsBackSymbol  = P.symbol + 'SetActionsBack';
    Andrew.EquipExtraCommand.params = P;

    // Which list the command window is showing.
    var MODE_MAIN      = '';
    var MODE_SUB       = 'sub';        // Favorites / Register / Back
    var MODE_FAVORITES = 'favorites';  // Set 1 ... Set N / Back

    function debugLog() {
        if (!P.debug) return;
        var args = ['[' + pluginName + ']'].concat(Array.prototype.slice.call(arguments));
        console.log.apply(console, args);
    }

    function isEnabled() {
        return P.switchId > 0 ? $gameSwitches.value(P.switchId) : true;
    }

    function indexOfSymbol(list, symbol) {
        for (var i = 0; i < list.length; i++) {
            if (list[i].symbol === symbol) return i;
        }
        return -1;
    }

    //-------------------------------------------------------------------------
    // Gear set storage (saved in $gameSystem)
    //-------------------------------------------------------------------------
    // A set is { actorId: n, equips: [ { c: 'weapon'|'armor'|'', id: n }, ... ] },
    // one entry per equipment slot, in slot order.
    Game_System.prototype.andrewEquipSets = function() {
        if (!this._andrewEquipSets) this._andrewEquipSets = [];
        return this._andrewEquipSets;
    };

    // The Favorite most recently chosen with OK (not Back): its position in the
    // list and its name at that time. Saved with the game.
    Game_System.prototype.andrewRecentSetIndex = function() {
        return (this._andrewRecentSetIndex === undefined) ? -1 : this._andrewRecentSetIndex;
    };
    Game_System.prototype.andrewRecentSetName = function() {
        return this._andrewRecentSetName || '';
    };
    Game_System.prototype.setAndrewRecentSet = function(index, name) {
        this._andrewRecentSetIndex = index;
        this._andrewRecentSetName = name;
    };

    // Label for set number index (0-based): its own name, or "Set N".
    function setLabel(index) {
        var set = $gameSystem.andrewEquipSets()[index];
        return (set && set.name) ? set.name : P.setText + ' ' + (index + 1);
    }

    // <RecentFavorite> becomes the remembered name in any text that goes through
    // convertEscapeCharacters (message windows, drawTextEx, help windows).
    var _Andrew_EEC_Window_convertEscapeCharacters = Window_Base.prototype.convertEscapeCharacters;
    Window_Base.prototype.convertEscapeCharacters = function(text) {
        if (typeof text === 'string' && /<RecentFavorite>/i.test(text)) {
            // Double any backslashes so a name can't be read as an escape code.
            var name = $gameSystem.andrewRecentSetName().replace(/\\/g, '\\\\');
            text = text.replace(/<RecentFavorite>/gi, function() { return name; });
        }
        return _Andrew_EEC_Window_convertEscapeCharacters.call(this, text);
    };

    function itemToRecord(item) {
        if (item && DataManager.isWeapon(item)) return { c: 'weapon', id: item.id };
        if (item && DataManager.isArmor(item))  return { c: 'armor',  id: item.id };
        return { c: '', id: 0 };
    }

    function recordToItem(record) {
        if (!record) return null;
        if (record.c === 'weapon') return $dataWeapons[record.id] || null;
        if (record.c === 'armor')  return $dataArmors[record.id] || null;
        return null;
    }

    // Stores the actor and everything they currently wear. Returns the new set's
    // number (1 = first set).
    Andrew.EquipExtraCommand.storeSet = function(actor) {
        var sets = $gameSystem.andrewEquipSets();
        sets.push({
            actorId: actor.actorId(),
            equips:  actor.equips().map(itemToRecord)
        });
        return sets.length;
    };

    // A copy of the set's actor wearing the set's gear, for previewing. The real
    // actor is never touched. Returns null if the actor no longer exists.
    function makeTempActor(set) {
        var actor = $gameActors.actor(set.actorId);
        if (!actor) return null;
        var temp = JsonEx.makeDeepCopy(actor);
        var slots = temp.equipSlots().length;
        for (var i = 0; i < slots; i++) {
            if (!temp._equips[i]) {
                temp._equips[i] = new Game_Item();
                temp._equips[i].setEquip(temp.equipSlots()[i] === 1, 0);
            }
            temp._equips[i].setObject(recordToItem(set.equips[i]));
        }
        temp.releaseUnequippableItems(true);
        temp.refresh();
        return temp;
    }

    //-------------------------------------------------------------------------
    // Plugin command: StoreEquipSet [actorId]
    //-------------------------------------------------------------------------
    var _Andrew_EEC_Interpreter_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        _Andrew_EEC_Interpreter_pluginCommand.call(this, command, args);
        var name = String(command).toLowerCase();
        debugLog('plugin command received:', JSON.stringify(command), JSON.stringify(args));
        if (name === P.storeCommand.toLowerCase()) {
            this.andrewStoreSetCommand(args);
        } else if (name === P.renameCommand.toLowerCase()) {
            this.andrewRenameSetCommand();
        } else if (name === P.clearRecentCommand.toLowerCase()) {
            this.andrewClearRecentCommand();
        }
    };

    // ClearRecentFavorite: delete the most recently chosen Favorite's data. The
    // remembered name stays so <RecentFavorite> still works afterwards.
    Game_Interpreter.prototype.andrewClearRecentCommand = function() {
        var sets = $gameSystem.andrewEquipSets();
        var index = $gameSystem.andrewRecentSetIndex();
        if (index < 0 || index >= sets.length) {
            debugLog(P.clearRecentCommand + ': no recent Favorite to delete');
            return;
        }
        sets.splice(index, 1);
        $gameSystem.setAndrewRecentSet(-1, $gameSystem.andrewRecentSetName());
        debugLog(P.clearRecentCommand + ': deleted set', index + 1, '| sets left:', sets.length);
    };

    // StoreEquipSet [actorId]
    Game_Interpreter.prototype.andrewStoreSetCommand = function(args) {
        var actorId = (args && args.length > 0) ? Number(args[0]) : 0;
        var actor = null;
        if (actorId > 0) {
            actor = $gameActors.actor(actorId);
        } else if (SceneManager._scene instanceof Scene_Equip) {
            actor = SceneManager._scene.actor();
        }
        if (!actor) {
            console.error('[' + pluginName + '] ' + P.storeCommand + ' needs an actor: give an actor ID, ' +
                'or run it while the equip scene is open.');
            return;
        }
        var number = Andrew.EquipExtraCommand.storeSet(actor);
        debugLog('stored set', number, 'for actor', actor.actorId());
    };

    // NameEquipSet: name prompt for the most recently created set.
    Game_Interpreter.prototype.andrewRenameSetCommand = function() {
        var scene = SceneManager._scene;
        var sets = $gameSystem.andrewEquipSets();
        if (!(scene instanceof Scene_Equip)) {
            console.error('[' + pluginName + '] ' + P.renameCommand + ' only works while the equip scene is open.');
            return;
        }
        if (sets.length === 0) {
            console.error('[' + pluginName + '] ' + P.renameCommand + ': there are no sets to name yet.');
            return;
        }
        var started = false;
        try {
            started = scene.startAndrewNameInput(sets.length - 1);
        } catch (e) {
            // Don't let a problem here abort the rest of the common event.
            console.error('[' + pluginName + '] Opening the name prompt failed:', e);
        }
        debugLog('name prompt for set', sets.length, started ? 'opened, event waiting' : 'NOT opened');
        if (started) this.setWaitMode('andrewNameInput');
    };

    // Hold the event until the name prompt is finished.
    var _Andrew_EEC_Interpreter_updateWaitMode = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function() {
        if (this._waitMode === 'andrewNameInput') {
            var scene = SceneManager._scene;
            var waiting = !!(scene && scene._andrewNameBusy);
            if (!waiting) this._waitMode = '';
            return waiting;
        }
        return _Andrew_EEC_Interpreter_updateWaitMode.call(this);
    };

    //-------------------------------------------------------------------------
    // Window_EquipCommand
    //-------------------------------------------------------------------------
    // Normal list: insert the command right after Equip.
    // Sub-list: Saved Sets / Register / Back (Saved Sets disabled with no sets).
    // Saved Sets list: Set 1 ... Set N, then Back.
    var _Andrew_EEC_Window_makeCommandList = Window_EquipCommand.prototype.makeCommandList;
    Window_EquipCommand.prototype.makeCommandList = function() {
        if (this._andrewMode === MODE_SUB) {
            var setCount = $gameSystem.andrewEquipSets().length;
            var hasSets = setCount > 0;
            debugLog('sub list built: saved sets =', setCount, '| Saved Sets enabled =', hasSets);
            this.addCommand(P.favoritesText, P.favoritesSymbol, hasSets);
            this.addCommand(P.registerText,  P.registerSymbol);
            this.addCommand(P.backText,      P.backSymbol);
            return;
        }
        if (this._andrewMode === MODE_FAVORITES) {
            var sets = $gameSystem.andrewEquipSets();
            for (var n = 0; n < sets.length; n++) {
                // ext carries the set's index so the scene can find it again.
                this.addCommand(setLabel(n), P.setSymbol, true, n);
            }
            this.addCommand(P.backText, P.setBackSymbol);
            return;
        }

        _Andrew_EEC_Window_makeCommandList.call(this);

        // addCommand always appends, so add it, take it back off the end, and
        // splice it into the wanted spot.
        this.addCommand(P.name, P.symbol, isEnabled());
        var entry = this._list.pop();

        var at = indexOfSymbol(this._list, 'equip');
        if (at >= 0) {
            at += 1;                                    // right after Equip
        } else {
            at = indexOfSymbol(this._list, 'clear');    // fallback: before Clear
            if (at < 0) at = 0;                         // last resort: the top
        }
        this._list.splice(at, 0, entry);
    };

    // Switch lists. selectSymbol picks where the cursor lands (default: the top).
    Window_EquipCommand.prototype.setAndrewMode = function(mode, selectSymbol) {
        this._andrewMode = mode;
        this.refresh();
        var index = selectSymbol ? indexOfSymbol(this._list, selectSymbol) : 0;
        this.select(index >= 0 ? index : 0);
        this.activate();
    };

    // The back button in the sub-list or set list steps back one list instead
    // of leaving the equip scene.
    var _Andrew_EEC_Window_callCancelHandler = Window_EquipCommand.prototype.callCancelHandler;
    Window_EquipCommand.prototype.callCancelHandler = function() {
        if (this._andrewMode === MODE_SUB) {
            this.callHandler(P.backSymbol);
        } else if (this._andrewMode === MODE_FAVORITES) {
            this.callHandler(P.setBackSymbol);
        } else {
            _Andrew_EEC_Window_callCancelHandler.call(this);
        }
    };

    // Help window text while the cursor is on the new command.
    var _Andrew_EEC_Window_updateHelp = Window_EquipCommand.prototype.updateHelp;
    Window_EquipCommand.prototype.updateHelp = function() {
        if (P.helpText !== '' && !this._andrewMode &&
            this.currentSymbol() === P.symbol && this._helpWindow) {
            this._helpWindow.setText(P.helpText);
        } else {
            _Andrew_EEC_Window_updateHelp.call(this);
        }
    };

    //-------------------------------------------------------------------------
    // Window_AndrewSetActions: Equip / Delete / Back for a chosen gear set
    //-------------------------------------------------------------------------
    function Window_AndrewSetActions() {
        this.initialize.apply(this, arguments);
    }
    Window_AndrewSetActions.prototype = Object.create(Window_Command.prototype);
    Window_AndrewSetActions.prototype.constructor = Window_AndrewSetActions;

    // Same size and text alignment as the equip command window it sits next to.
    Window_AndrewSetActions.prototype.initialize = function(x, y, width, height, align) {
        this._andrewWidth = width;
        this._andrewHeight = height;
        this._andrewAlign = align;
        Window_Command.prototype.initialize.call(this, x, y);
    };

    Window_AndrewSetActions.prototype.windowWidth = function() {
        return this._andrewWidth;
    };

    Window_AndrewSetActions.prototype.windowHeight = function() {
        return this._andrewHeight;
    };

    Window_AndrewSetActions.prototype.maxCols = function() {
        return 1;
    };

    Window_AndrewSetActions.prototype.itemTextAlign = function() {
        return this._andrewAlign;
    };

    // Help text for the option under the cursor (Back clears it).
    Window_AndrewSetActions.prototype.updateHelp = function() {
        var symbol = this.currentSymbol();
        var text = '';
        if (symbol === P.setEquipSymbol)  text = P.equipHelpText;
        if (symbol === P.setDeleteSymbol) text = P.deleteHelpText;
        this._helpWindow.setText(text);
    };

    Window_AndrewSetActions.prototype.makeCommandList = function() {
        this.addCommand(P.setEquipText,  P.setEquipSymbol);
        this.addCommand(P.setDeleteText, P.setDeleteSymbol);
        this.addCommand(P.backText,      P.setActionsBackSymbol);
    };

    //-------------------------------------------------------------------------
    // Scene_Equip: wire up the handlers
    //-------------------------------------------------------------------------
    var _Andrew_EEC_Scene_createCommandWindow = Scene_Equip.prototype.createCommandWindow;
    Scene_Equip.prototype.createCommandWindow = function() {
        _Andrew_EEC_Scene_createCommandWindow.call(this);
        var win = this._commandWindow;
        win.setHandler(P.symbol,          this.onAndrewExtraCommand.bind(this));
        win.setHandler(P.favoritesSymbol, this.onAndrewFavorites.bind(this));
        win.setHandler(P.registerSymbol,  this.onAndrewRegister.bind(this));
        win.setHandler(P.backSymbol,      this.onAndrewBack.bind(this));
        win.setHandler(P.setSymbol,       this.onAndrewSet.bind(this));
        win.setHandler(P.setBackSymbol,   this.onAndrewSetBack.bind(this));
    };

    // The new command: run its script, then open the sub-list.
    Scene_Equip.prototype.onAndrewExtraCommand = function() {
        this.runAndrewScript('script', P.script);
        this._commandWindow.setAndrewMode(MODE_SUB);
    };

    // Saved Sets: run its script, then open the gear set list. (The window already
    // refuses OK while the option is disabled; this guards the other ways in.)
    Scene_Equip.prototype.onAndrewFavorites = function() {
        if ($gameSystem.andrewEquipSets().length === 0) {
            SoundManager.playBuzzer();
            this._commandWindow.activate();
            return;
        }
        this.runAndrewScript('favorites', P.favoritesScript);
        this._commandWindow.setAndrewMode(MODE_FAVORITES);
    };

    // Register: run its script, then the common event. The command window stays
    // inactive while the event runs; updateAndrewCommonEvent re-activates it.
    Scene_Equip.prototype.onAndrewRegister = function() {
        this.runAndrewScript('register', P.registerScript);
        if (!this.startAndrewCommonEvent(P.registerEventId)) {
            this._commandWindow.activate();
        }
    };

    // Back in the sub-list (OK on Back, or the back button): normal list.
    Scene_Equip.prototype.onAndrewBack = function() {
        this._commandWindow.setAndrewMode(MODE_MAIN, P.symbol);
    };

    // OK on a gear set: remember it as the most recent Favorite and open the
    // Equip / Delete / Back window beside the list.
    Scene_Equip.prototype.onAndrewSet = function() {
        var index = this._commandWindow.currentExt();
        var sets = $gameSystem.andrewEquipSets();
        if (typeof index !== 'number' || !sets[index]) {
            this._commandWindow.activate();
            return;
        }
        $gameSystem.setAndrewRecentSet(index, setLabel(index));
        this._andrewActionSetIndex = index;
        this._andrewActionSetRef = sets[index];   // to tell later whether it was deleted
        debugLog('recent Favorite:', index + 1, JSON.stringify(setLabel(index)));
        this.openAndrewSetActions();
    };

    // The set list stays where it is (inactive, cursor still on the chosen set, so
    // the preview keeps showing) while this window has control.
    Scene_Equip.prototype.openAndrewSetActions = function() {
        if (this._andrewActionWindow) return;
        var list = this._commandWindow;
        var win = new Window_AndrewSetActions(list.x + list.width, list.y,
            list.width, list.height, list.itemTextAlign());
        win.setHandler(P.setEquipSymbol,       this.onAndrewSetEquip.bind(this));
        win.setHandler(P.setDeleteSymbol,      this.onAndrewSetDelete.bind(this));
        win.setHandler(P.setActionsBackSymbol, this.closeAndrewSetActions.bind(this));
        win.setHandler('cancel',               this.closeAndrewSetActions.bind(this));
        win.setHelpWindow(this._helpWindow);
        this._andrewActionWindow = win;
        this.addWindow(win);
        debugLog('set actions window opened at', win.x + ',' + win.y, win.width + 'x' + win.height);
    };

    // Equip: put the set's gear on its actor from the party inventory.
    Scene_Equip.prototype.onAndrewSetEquip = function() {
        var changed = this.equipAndrewSet(this._andrewActionSetIndex);
        SoundManager.playEquip();            // every press, whether or not anything changed
        debugLog('equip set', this._andrewActionSetIndex + 1, ': slots changed =', changed);
        this.refreshAfterAndrewEquip();
        this._andrewActionWindow.activate();     // OK deactivated it
    };

    // Returns how many slots changed.
    Scene_Equip.prototype.equipAndrewSet = function(setIndex) {
        var set = $gameSystem.andrewEquipSets()[setIndex];
        var actor = set && $gameActors.actor(set.actorId);
        if (!actor) return 0;
        var changed = 0;
        var slots = actor.equipSlots();
        for (var i = 0; i < slots.length; i++) {
            var record = set.equips[i] || { c: '', id: 0 };
            var wanted = recordToItem(record);
            var current = actor.equips()[i] || null;
            if (record.c !== '' && !wanted) continue;      // saved gear no longer exists
            if (wanted === current) continue;              // already right
            if (!actor.isEquipChangeOk(i)) continue;       // slot locked or sealed
            if (wanted) {
                if (wanted.etypeId !== slots[i]) continue; // wrong kind of slot now
                if (!actor.canEquip(wanted)) continue;     // actor can't wear it
                if (!$gameParty.hasItem(wanted)) continue; // not in the inventory: leave the slot
            } else if (!P.unequipEmpty) {
                continue;                                  // empty slots left alone
            }
            actor.changeEquip(i, wanted);
            if ((actor.equips()[i] || null) === wanted) changed++;
        }
        return changed;
    };

    // The actor's gear changed: show it, and rebuild the preview from the new gear.
    Scene_Equip.prototype.refreshAfterAndrewEquip = function() {
        this._andrewPreviewIndex = -1;
        this.clearAndrewSetPreview();
        ['_statusWindow', '_slotWindow', '_itemWindow', '_compareWindow'].forEach(function(key) {
            if (this[key]) this[key].refresh();
        }, this);
    };

    // Delete: run the common event in this scene. If there isn't one, just hand
    // control back to the window.
    Scene_Equip.prototype.onAndrewSetDelete = function() {
        if (!this.startAndrewCommonEvent(P.deleteEventId)) {
            this._andrewActionWindow.activate();
        }
    };

    // Cancel or Back. This runs inside the window layer's update loop, so only hide
    // the window here; updateAndrewSetActions removes it afterwards and gives the
    // cursor back to the set list.
    Scene_Equip.prototype.closeAndrewSetActions = function() {
        var win = this._andrewActionWindow;
        if (!win) return;
        win.deactivate();
        win.hide();
        this._andrewActionClosing = true;
    };

    Scene_Equip.prototype.updateAndrewSetActions = function() {
        if (!this._andrewActionClosing) return;
        this._andrewActionClosing = false;
        this._windowLayer.removeChild(this._andrewActionWindow);
        this._andrewActionWindow = null;
        this._commandWindow.activate();
        debugLog('set actions window closed, cursor back on the set list');
    };

    // Back below the sets (OK on Back, or the back button): the sub-list, with
    // the cursor on Favorites.
    Scene_Equip.prototype.onAndrewSetBack = function() {
        this._commandWindow.setAndrewMode(MODE_SUB, P.favoritesSymbol);
    };

    //-------------------------------------------------------------------------
    // Gear set preview
    //-------------------------------------------------------------------------
    // While the cursor is on a Set, show that character wearing that gear:
    //   status window  -> the set's actor wearing the set (face, name, HP/MP)
    //   slot window    -> what the set holds in each slot
    //   compare window -> stat changes from the actor's current gear to the set
    // When the cursor leaves, refreshActor puts the real actor back everywhere.
    Scene_Equip.prototype.andrewWantedPreview = function() {
        var win = this._commandWindow;
        if (!win || win._andrewMode !== MODE_FAVORITES) return -1;
        if (win.currentSymbol() !== P.setSymbol) return -1;
        var index = win.currentExt();
        return (typeof index === 'number') ? index : -1;
    };

    Scene_Equip.prototype.updateAndrewSetPreview = function() {
        var shown = (this._andrewPreviewIndex === undefined) ? -1 : this._andrewPreviewIndex;
        var wanted = this.andrewWantedPreview();
        if (wanted === shown) return;
        this._andrewPreviewIndex = wanted;

        if (wanted < 0) {
            this.clearAndrewSetPreview();
            return;
        }
        var set = $gameSystem.andrewEquipSets()[wanted];
        var real = set && $gameActors.actor(set.actorId);
        var temp = set && makeTempActor(set);
        if (!real || !temp) {
            this._andrewPreviewIndex = -1;
            this.clearAndrewSetPreview();
            return;
        }
        this._statusWindow.setActor(temp);
        this._slotWindow.setActor(temp);
        this._compareWindow.setActor(real);
        this._compareWindow.setTempActor(temp);
    };

    Scene_Equip.prototype.clearAndrewSetPreview = function() {
        this.refreshActor();                    // real actor back on every window
        this._compareWindow.setTempActor(null);
    };

    // Changing actor with LB/RB / PgUp/PgDn restores the real display; if the
    // cursor is still on a set, show the preview again on the next frame.
    var _Andrew_EEC_Scene_onActorChange = Scene_Equip.prototype.onActorChange;
    Scene_Equip.prototype.onActorChange = function() {
        _Andrew_EEC_Scene_onActorChange.call(this);
        this._andrewPreviewIndex = -1;
    };

    //-------------------------------------------------------------------------
    // Name prompt (MV's Window_NameEdit + Window_NameInput inside the scene)
    //-------------------------------------------------------------------------
    // Using the windows directly, instead of pushing Scene_Name, keeps this equip
    // scene (and the common event that is running in it) alive: pushing another
    // scene and popping back would rebuild the equip scene from scratch.
    Scene_Equip.prototype.startAndrewNameInput = function(setIndex) {
        var set = $gameSystem.andrewEquipSets()[setIndex];
        var actor = set && $gameActors.actor(set.actorId);
        if (!actor) {
            console.error('[' + pluginName + '] Can\'t open the name prompt: set ' + (setIndex + 1) + ' has no valid actor.');
            return false;
        }
        var max = P.nameMaxLength;
        var edit = new Window_NameEdit(actor, max);
        // Start from the set's own name (empty if it has none), not the actor's name.
        edit._name = (set.name || '').slice(0, max);
        edit._index = edit._name.length;
        edit._defaultName = edit._name;
        edit.refresh();

        var input = new Window_NameInput(edit);
        input.setHandler('ok', this.onAndrewNameInputOk.bind(this));

        this._andrewNameEdit = edit;
        this._andrewNameInput = input;
        this._andrewNameSetIndex = setIndex;
        this.addWindow(edit);
        this.addWindow(input);
        input.activate();
        this._andrewNameBusy = true;
        debugLog('name windows added. edit:', edit.x + ',' + edit.y, edit.width + 'x' + edit.height,
            '| input:', input.x + ',' + input.y, input.width + 'x' + input.height,
            '| input active:', input.active, '| window layer children:', this._windowLayer.children.length);
        return true;
    };

    // Called from inside Window_NameInput's own update, which is itself inside
    // the window layer's update loop. So just save the name and hide the windows
    // here; updateAndrewNameInput removes them afterwards.
    Scene_Equip.prototype.onAndrewNameInputOk = function() {
        var set = $gameSystem.andrewEquipSets()[this._andrewNameSetIndex];
        if (set) set.name = this._andrewNameEdit.name();
        debugLog('name confirmed for set', this._andrewNameSetIndex + 1, ':', JSON.stringify(set && set.name));
        this._andrewNameInput.deactivate();
        this._andrewNameInput.hide();
        this._andrewNameEdit.hide();
        this._andrewNameConfirmed = true;
    };

    // Runs after the scene's windows have updated. Removes the finished prompt and
    // lets the event carry on (from the next frame).
    Scene_Equip.prototype.updateAndrewNameInput = function() {
        if (!this._andrewNameConfirmed) return;
        this._andrewNameConfirmed = false;
        this._windowLayer.removeChild(this._andrewNameEdit);
        this._windowLayer.removeChild(this._andrewNameInput);
        this._andrewNameEdit = null;
        this._andrewNameInput = null;
        this._andrewNameBusy = false;
        debugLog('name windows removed, event may continue');
    };

    //-------------------------------------------------------------------------
    // Running a common event inside the equip scene
    //-------------------------------------------------------------------------
    // Message windows so Show Text / Show Choices etc. have something to draw on.
    // Named like Scene_Map's so other plugins that look for them still find them.
    var _Andrew_EEC_Scene_create = Scene_Equip.prototype.create;
    Scene_Equip.prototype.create = function() {
        _Andrew_EEC_Scene_create.call(this);
        if ((P.registerEventId > 0 || P.deleteEventId > 0) && P.eventMessages) {
            this.createAndrewMessageWindows();
        }
    };

    Scene_Equip.prototype.createAndrewMessageWindows = function() {
        this._messageWindow = new Window_Message();
        this.addWindow(this._messageWindow);
        this._messageWindow.subWindows().forEach(function(window) {
            this.addWindow(window);
        }, this);
        this._scrollTextWindow = new Window_ScrollText();
        this.addWindow(this._scrollTextWindow);
    };

    // Returns true if an event was started (the caller must then leave the
    // command window inactive), false if there is nothing to run.
    Scene_Equip.prototype.startAndrewCommonEvent = function(eventId) {
        if (this._andrewInterpreter) return true;      // already running
        if (eventId <= 0) return false;
        var data = $dataCommonEvents && $dataCommonEvents[eventId];
        if (!data || !data.list || data.list.length === 0) {
            console.error('[' + pluginName + '] Common event ' + eventId + ' does not exist or is empty.');
            return false;
        }
        var interpreter = new Game_Interpreter();
        interpreter.setup(data.list, 0);
        this._andrewInterpreter = interpreter;
        debugLog('common event', eventId, 'started with', data.list.length, 'commands');
        return true;
    };

    var _Andrew_EEC_Scene_update = Scene_Equip.prototype.update;
    Scene_Equip.prototype.update = function() {
        _Andrew_EEC_Scene_update.call(this);
        this.updateAndrewCommonEvent();
        this.updateAndrewNameInput();
        this.updateAndrewSetActions();
        this.updateAndrewSetPreview();
        this.traceAndrewAfterEvent();
    };

    Scene_Equip.prototype.updateAndrewCommonEvent = function() {
        var interpreter = this._andrewInterpreter;
        if (!interpreter) return;
        try {
            interpreter.update();
        } catch (e) {
            console.error('[' + pluginName + '] Common event failed:', e && e.stack ? e.stack : e);
            interpreter.terminate();
        }
        if (!interpreter.isRunning()) {
            this._andrewInterpreter = null;
            debugLog('common event finished');
            this.onAndrewCommonEventEnd();
        }
    };

    // The event may have changed equipment, items, switches or variables.
    Scene_Equip.prototype.onAndrewCommonEventEnd = function() {
        var self = this;
        // The event may have changed sets or gear: drop the preview so it is rebuilt.
        this._andrewPreviewIndex = -1;
        try {
            this.clearAndrewSetPreview();
        } catch (e) {
            console.error('[' + pluginName + '] Clearing the preview failed:', e && e.stack ? e.stack : e);
        }
        // Each refresh is guarded so one failing window can't stop the rest (or
        // throw into the scene update and halt the game).
        ['_statusWindow', '_slotWindow', '_itemWindow', '_compareWindow', '_commandWindow'].forEach(function(key) {
            var win = self[key];
            if (!win) return;
            try {
                win.refresh();
                debugLog('refreshed', key);
            } catch (e) {
                console.error('[' + pluginName + '] Refreshing ' + key + ' failed:', e && e.stack ? e.stack : e);
            }
        });
        if (this._andrewActionWindow) {
            this.onAndrewActionEventEnd();
        } else {
            this._commandWindow.activate();
        }
        this._andrewTraceFrames = 3;
        debugLog('command window re-activated. mode:', JSON.stringify(this._commandWindow._andrewMode),
            '| index:', this._commandWindow.index(), '| symbol:', this._commandWindow.currentSymbol());
    };

    // An event started from the Equip / Delete / Back window has ended. If it
    // deleted the set, close the window (the set list takes over); otherwise the
    // window gets control back.
    Scene_Equip.prototype.onAndrewActionEventEnd = function() {
        var list = this._commandWindow;
        var max = list.maxItems();
        if (list.index() >= max) list.select(Math.max(0, max - 1));   // list may be shorter now
        var sets = $gameSystem.andrewEquipSets();
        if (sets.indexOf(this._andrewActionSetRef) < 0) {
            this.closeAndrewSetActions();       // removed, and the list re-activated, this frame
        } else {
            this._andrewActionWindow.activate();
        }
    };

    // Debug only: for a few frames after the event ends, report the scene's state.
    // If these lines keep coming the scene is still updating normally.
    Scene_Equip.prototype.traceAndrewAfterEvent = function() {
        if (!P.debug || !this._andrewTraceFrames) return;
        this._andrewTraceFrames--;
        var win = this._commandWindow;
        debugLog('frame after event:', 'command window active:', win.active,
            '| open:', win.isOpen && win.isOpen(), '| visible:', win.visible,
            '| name windows busy:', !!this._andrewNameBusy,
            '| input ok:', Input.isPressed('ok'), 'cancel:', Input.isPressed('cancel'));
    };

    var compiled = {};
    Scene_Equip.prototype.runAndrewScript = function(key, code) {
        if (String(code).trim() === '') return;
        try {
            if (!compiled[key]) compiled[key] = new Function('scene', 'actor', code);
            compiled[key].call(this, this, this.actor());
        } catch (e) {
            console.error('[' + pluginName + '] ' + key + ' script failed:', e);
        }
    };

})();