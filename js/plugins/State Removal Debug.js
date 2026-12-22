//=============================================================================
// Andrew_StateTurnDebug.js
//=============================================================================
// v1.01
//=============================================================================

/*:
 * @plugindesc v1.01 Debug logger: traces state adds, turn counters and
 * removals in battle (with stack traces) to the dev console.
 * @author Andrew
 *
 * @param Command Name
 * @text Command Name
 * @desc The plugin command word (no spaces).
 * @default StateDebug
 *
 * @param Enabled At Start
 * @text Enabled At Start
 * @type boolean
 * @on Enabled
 * @off Disabled
 * @desc Whether logging is on when the game boots.
 * @default true
 *
 * @param Watch State IDs
 * @text Watch State IDs
 * @desc State IDs to trace, separated by commas or spaces (e.g. 12, 15).
 * Leave blank to trace every state (very noisy).
 * @default
 *
 * @param Stack Trace Depth
 * @text Stack Trace Depth
 * @type number
 * @min 1
 * @desc How many stack frames to show in the collapsible stack traces.
 * YEP alias chains are long, so keep this at 25 or higher.
 * @default 25
 *
 * @param Log Turn Markers
 * @text Log Turn Markers
 * @type boolean
 * @on Log
 * @off Skip
 * @desc Log a marker line at the start/end of each turn and at the start/end
 * of each action, so state events can be placed in sequence.
 * @default true
 *
 * @param Detect Unexplained Changes
 * @text Detect Unexplained Changes
 * @type boolean
 * @on Detect
 * @off Skip
 * @desc Every frame, compare watched states/turn counters against the last
 * known values and report changes that did not go through a logged hook
 * (i.e. something wrote to _states/_stateTurns directly).
 * @default true
 *
 * @help
 * ============================================================================
 * Andrew_StateTurnDebug
 * ============================================================================
 * A debugging aid. It changes no game behavior; it only writes to the
 * developer console (press F8 during a playtest to open it).
 *
 * Set "Watch State IDs" to the state that is expiring too early, start a
 * battle, trigger the skill, and read the console. Every line starts with
 * [StateDebug] and a [T<turn>/<phase>] tag. Lines ending in an arrow (the
 * ones that say "stack") are collapsible: click them to see the call stack,
 * which names the plugin file and function responsible.
 *
 * What gets logged
 *   ADD          addState called: was it addable, turns before/after, plus the
 *                database values (removal timing, min/max turns).
 *   SET TURNS    the turn counter was (re)assigned, with a stack trace.
 *   UPDATE TURNS the per-turn countdown ran (shows each decrement and
 *                whether it was a forced turn).
 *   AUTO-REMOVAL CHECK  removeStatesAuto ran, which states it considered and
 *                which were EXPIRED.
 *   REMOVE       eraseState ran (the actual removal) with a stack trace.
 *   CLEAR ALL    clearStates ran (death, etc.) with a stack trace.
 *   TRANSFORM    an enemy transformed (before/after states).
 *   UNEXPLAINED  a watched state or its counter changed without passing
 *                through any of the hooks above.
 *   ---          turn/action markers (optional).
 *
 * Plugin Commands (default word: StateDebug)
 *   StateDebug on            Start logging.
 *   StateDebug off           Stop logging.
 *   StateDebug dump          Print every battler's watched states and turns
 *                            right now.
 *   StateDebug watch 12 15   Change the watched state IDs.
 *   StateDebug watch all     Watch every state.
 *
 * Console API (type these in the F8 console)
 *   Andrew.SD.setEnabled(true/false)
 *   Andrew.SD.watch([12, 15])    // empty array = all states
 *   Andrew.SD.dump()
 *
 * Load Order
 * Load it BELOW all YEP plugins and your other state-related plugins so it
 * wraps their final versions of addState / eraseState / updateStateTurns, etc.
 *
 * Version history
 *   v1.01  Fixed truncated stack traces: raised Error.stackTraceLimit (V8's
 *          default of 10 frames cut off the real caller behind YEP's alias
 *          chains). Default Stack Trace Depth is now 25.
 *   v1.00  Initial release.
 */

(function () {
    'use strict';

    window.Andrew = window.Andrew || {};
    Andrew.SD = Andrew.SD || {};
    Andrew.SD.version = '1.01';

    //-------------------------------------------------------------------------
    // Parameters (filename is self-detected so renaming the file is safe)
    //-------------------------------------------------------------------------
    var fileName = (function () {
        var src = (document.currentScript && document.currentScript.src) || '';
        var m = decodeURIComponent(src).match(/([^\/\\]+)\.js(?:\?.*)?$/);
        return m ? m[1] : 'Andrew_StateTurnDebug';
    })();
    var params = PluginManager.parameters(fileName);

    function readBool(value, fallback) {
        if (value === undefined || value === '') return fallback;
        return String(value).toLowerCase() === 'true';
    }

    var COMMAND_NAME = String(params['Command Name'] || 'StateDebug').trim();
    var PREFIX = '[StateDebug]';
    var TIMING = ['none', 'action end', 'turn end'];

    var enabled = readBool(params['Enabled At Start'], true);
    var stackDepth = Math.max(1, Number(params['Stack Trace Depth']) || 25);

    // V8 records only 10 stack frames by default, and a few of those are this
    // plugin's own frames (filtered out later), so long YEP alias chains push
    // the real caller out of the trace. Raise the limit so it is captured.
    if (typeof Error.stackTraceLimit === 'number') {
        Error.stackTraceLimit = Math.max(Error.stackTraceLimit, stackDepth + 20);
    }
    var markers = readBool(params['Log Turn Markers'], true);
    var detectUnexplained = readBool(params['Detect Unexplained Changes'], true);

    var watchMap = {};
    var watchAll = true;
    var cache = new WeakMap();
    var notedStates = {};

    function setWatch(list) {
        watchMap = {};
        var count = 0;
        (list || []).forEach(function (id) {
            id = Number(id);
            if (id > 0) {
                watchMap[id] = true;
                count++;
            }
        });
        watchAll = count === 0;
        cache = new WeakMap();
    }

    setWatch(String(params['Watch State IDs'] || '').split(/[\s,]+/));

    //-------------------------------------------------------------------------
    // Helpers
    //-------------------------------------------------------------------------
    function inBattle() {
        return enabled && typeof $gameParty !== 'undefined' && $gameParty &&
            $gameParty.inBattle();
    }

    function watched(id) {
        return watchAll || !!watchMap[id];
    }

    function sname(id) {
        var s = $dataStates[id];
        return '#' + id + ' ' + (s ? s.name : '?');
    }

    function turnsOf(b, id) {
        var t = b._stateTurns ? b._stateTurns[id] : undefined;
        return t === undefined ? '-' : t;
    }

    function who(b) {
        if (b instanceof Game_Actor) {
            return 'Actor#' + b.actorId() + ' ' + b.name();
        }
        return 'Enemy[' + $gameTroop.members().indexOf(b) + '] ' + b.name() +
            ' (enemyId ' + b.enemyId() + ')';
    }

    function hasWatched(b) {
        return !!(b._states && b._states.some(watched));
    }

    function summary(b) {
        var out = (b._states || []).filter(watched).map(function (id) {
            return sname(id) + '(' + turnsOf(b, id) + ')';
        });
        return out.length ? out.join(', ') : 'none';
    }

    function ctx() {
        var turn = (typeof $gameTroop !== 'undefined' && $gameTroop) ?
            $gameTroop.turnCount() : '?';
        return 'T' + turn + '/' + (BattleManager._phase || '-');
    }

    function forced() {
        return typeof BattleManager.isForcedTurn === 'function' ?
            BattleManager.isForcedTurn() : '?';
    }

    function dbInfo(id) {
        var s = $dataStates[id];
        if (!s) return 'no database entry';
        return 'db: removal=' + (TIMING[s.autoRemovalTiming] !== undefined ?
            TIMING[s.autoRemovalTiming] : s.autoRemovalTiming) +
            ', turns=' + s.minTurns + '-' + s.maxTurns +
            ', byDamage=' + s.removeByDamage +
            (s.removeByDamage ? '(' + s.chanceByDamage + '%)' : '') +
            ', byRestriction=' + s.removeByRestriction;
    }

    function trimmedStack() {
        var encoded = encodeURIComponent(fileName);
        var lines = String(new Error().stack).split('\n').slice(1);
        lines = lines.filter(function (l) {
            return l.indexOf(fileName) === -1 && l.indexOf(encoded) === -1;
        });
        return lines.slice(0, stackDepth).join('\n');
    }

    function log(msg, withStack) {
        if (!enabled) return;
        var line = PREFIX + ' [' + ctx() + '] ' + msg;
        if (withStack) {
            console.groupCollapsed(line + '  (stack)');
            console.log(trimmedStack());
            console.groupEnd();
        } else {
            console.log(line);
        }
    }

    function noteOnce(id) {
        if (notedStates[id]) return;
        notedStates[id] = true;
        var s = $dataStates[id];
        if (s && s.note && s.note.trim()) {
            log('NOTE ' + sname(id) + ' notetag:\n' + s.note.trim());
        }
    }

    function battlers() {
        return $gameParty.battleMembers().concat($gameTroop.members());
    }

    //-------------------------------------------------------------------------
    // Change detection cache
    //-------------------------------------------------------------------------
    function sig(b) {
        var o = {};
        (b._states || []).forEach(function (id) {
            if (watched(id)) o[id] = turnsOf(b, id);
        });
        return o;
    }

    function refreshCache(b) {
        cache.set(b, sig(b));
    }

    function diffAll() {
        battlers().forEach(function (b) {
            var cur = sig(b);
            var prev = cache.get(b);
            cache.set(b, cur);
            if (!prev) return;
            Object.keys(cur).forEach(function (id) {
                if (!(id in prev)) {
                    log('UNEXPLAINED ' + sname(id) + ' appeared on ' + who(b) +
                        ' (turns=' + cur[id] + ') without passing through addState');
                } else if (prev[id] !== cur[id]) {
                    log('UNEXPLAINED ' + sname(id) + ' turns ' + prev[id] +
                        ' -> ' + cur[id] + ' on ' + who(b) +
                        ' outside the tracked hooks');
                }
            });
            Object.keys(prev).forEach(function (id) {
                if (!(id in cur)) {
                    log('UNEXPLAINED ' + sname(id) + ' disappeared from ' + who(b) +
                        ' (turns was ' + prev[id] + ') without passing through eraseState');
                }
            });
        });
    }

    //-------------------------------------------------------------------------
    // Public API
    //-------------------------------------------------------------------------
    Andrew.SD.setEnabled = function (value) {
        enabled = !!value;
        cache = new WeakMap();
        console.log(PREFIX + ' logging ' + (enabled ? 'ON' : 'OFF'));
    };

    Andrew.SD.watch = function (list) {
        setWatch(list);
        console.log(PREFIX + ' watching ' +
            (watchAll ? 'ALL states' : Object.keys(watchMap).join(', ')));
    };

    Andrew.SD.dump = function () {
        if (typeof $gameParty === 'undefined' || !$gameParty || !$gameParty.inBattle()) {
            console.log(PREFIX + ' dump: not in battle');
            return;
        }
        console.log(PREFIX + ' [' + ctx() + '] DUMP (watching ' +
            (watchAll ? 'ALL' : Object.keys(watchMap).join(', ')) + ')');
        battlers().forEach(function (b) {
            console.log('    ' + who(b) + ': ' + summary(b));
        });
    };

    //-------------------------------------------------------------------------
    // Plugin command
    //-------------------------------------------------------------------------
    var _Game_Interpreter_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function (command, args) {
        _Game_Interpreter_pluginCommand.call(this, command, args);
        if (String(command).toLowerCase() !== COMMAND_NAME.toLowerCase()) return;
        var sub = String((args && args[0]) || 'dump').toLowerCase();
        if (sub === 'on') {
            Andrew.SD.setEnabled(true);
        } else if (sub === 'off') {
            Andrew.SD.setEnabled(false);
        } else if (sub === 'dump') {
            Andrew.SD.dump();
        } else if (sub === 'watch') {
            var rest = (args || []).slice(1);
            if (rest.length === 0 || String(rest[0]).toLowerCase() === 'all') {
                Andrew.SD.watch([]);
            } else {
                Andrew.SD.watch(rest);
            }
        }
    };

    //-------------------------------------------------------------------------
    // Battle start / markers
    //-------------------------------------------------------------------------
    var _BattleManager_startBattle = BattleManager.startBattle;
    BattleManager.startBattle = function () {
        _BattleManager_startBattle.call(this);
        cache = new WeakMap();
        if (enabled) {
            console.log(PREFIX + ' battle started, watching ' +
                (watchAll ? 'ALL states' : 'state IDs ' + Object.keys(watchMap).join(', ')));
        }
    };

    function wrapMarker(name, describe) {
        var original = BattleManager[name];
        if (typeof original !== 'function') return;
        BattleManager[name] = function () {
            if (markers && inBattle()) log('--- ' + name + ' ' + describe.call(this));
            return original.apply(this, arguments);
        };
    }

    wrapMarker('startTurn', function () {
        return '(turn count before: ' + $gameTroop.turnCount() + ')';
    });
    wrapMarker('endTurn', function () {
        return '(turn count: ' + $gameTroop.turnCount() + ', forced=' + forced() + ')';
    });
    wrapMarker('startAction', function () {
        var s = this._subject;
        var a = s && s.currentAction ? s.currentAction() : null;
        var item = a && a.item ? a.item() : null;
        return (s ? who(s) : '?') + ' uses ' + (item ? item.name : '?');
    });
    wrapMarker('endAction', function () {
        return this._subject ? who(this._subject) : '?';
    });

    //-------------------------------------------------------------------------
    // State hooks
    //-------------------------------------------------------------------------
    var _Game_Battler_addState = Game_Battler.prototype.addState;
    Game_Battler.prototype.addState = function (stateId) {
        if (!(inBattle() && watched(stateId))) {
            return _Game_Battler_addState.apply(this, arguments);
        }
        noteOnce(stateId);
        var addable = this.isStateAddable(stateId);
        var already = this.isStateAffected(stateId);
        var before = turnsOf(this, stateId);
        var result = _Game_Battler_addState.apply(this, arguments);
        log('ADD ' + sname(stateId) + ' on ' + who(this) + ' | addable=' + addable +
            ', alreadyAffected=' + already + ', turns ' + before + ' -> ' +
            turnsOf(this, stateId) + ', affectedNow=' + this.isStateAffected(stateId) +
            ', forcedTurn=' + forced() + ' | ' + dbInfo(stateId));
        refreshCache(this);
        return result;
    };

    var _Game_BattlerBase_resetStateCounts = Game_BattlerBase.prototype.resetStateCounts;
    Game_BattlerBase.prototype.resetStateCounts = function (stateId) {
        var before = turnsOf(this, stateId);
        _Game_BattlerBase_resetStateCounts.apply(this, arguments);
        if (inBattle() && watched(stateId)) {
            log('SET TURNS ' + sname(stateId) + ' on ' + who(this) + ': ' + before +
                ' -> ' + turnsOf(this, stateId) + ' | ' + dbInfo(stateId), true);
            refreshCache(this);
        }
    };

    var _Game_BattlerBase_updateStateTurns = Game_BattlerBase.prototype.updateStateTurns;
    Game_BattlerBase.prototype.updateStateTurns = function () {
        var track = inBattle() && hasWatched(this);
        var before = track ? sig(this) : null;
        _Game_BattlerBase_updateStateTurns.apply(this, arguments);
        if (track) {
            var after = sig(this);
            var changes = Object.keys(before).map(function (id) {
                return sname(id) + ': ' + before[id] + ' -> ' +
                    (id in after ? after[id] : 'gone');
            }).join(', ');
            log('UPDATE TURNS on ' + who(this) + ' | ' + changes +
                ' | forcedTurn=' + forced());
            refreshCache(this);
        }
    };

    var _Game_Battler_removeStatesAuto = Game_Battler.prototype.removeStatesAuto;
    Game_Battler.prototype.removeStatesAuto = function (timing) {
        if (inBattle() && this._states) {
            var self = this;
            var candidates = this._states.filter(function (id) {
                var s = $dataStates[id];
                return s && s.autoRemovalTiming === timing && watched(id);
            }).map(function (id) {
                return sname(id) + '(turns=' + turnsOf(self, id) +
                    (self.isStateExpired(id) ? ', EXPIRED' : '') + ')';
            });
            if (candidates.length) {
                log('AUTO-REMOVAL CHECK timing=' + timing + ' (' +
                    (TIMING[timing] || '?') + ') on ' + who(this) + ': ' +
                    candidates.join(', '));
            }
        }
        return _Game_Battler_removeStatesAuto.apply(this, arguments);
    };

    var _Game_BattlerBase_eraseState = Game_BattlerBase.prototype.eraseState;
    Game_BattlerBase.prototype.eraseState = function (stateId) {
        if (inBattle() && watched(stateId) && this._states &&
            this._states.indexOf(stateId) >= 0) {
            log('REMOVE ' + sname(stateId) + ' from ' + who(this) +
                ' | turns left=' + turnsOf(this, stateId) + ' | ' + dbInfo(stateId), true);
        }
        _Game_BattlerBase_eraseState.apply(this, arguments);
        if (inBattle()) refreshCache(this);
    };

    var _Game_BattlerBase_clearStates = Game_BattlerBase.prototype.clearStates;
    Game_BattlerBase.prototype.clearStates = function () {
        if (inBattle() && hasWatched(this)) {
            log('CLEAR ALL STATES on ' + who(this) + ' | had: ' + summary(this), true);
        }
        _Game_BattlerBase_clearStates.apply(this, arguments);
        if (inBattle()) refreshCache(this);
    };

    ['onTurnEnd', 'onAllActionsEnd'].forEach(function (name) {
        var original = Game_Battler.prototype[name];
        if (typeof original !== 'function') return;
        Game_Battler.prototype[name] = function () {
            if (markers && inBattle() && hasWatched(this)) {
                log(name + ' on ' + who(this) + ' | states: ' + summary(this) +
                    ' | forcedTurn=' + forced());
            }
            return original.apply(this, arguments);
        };
    });

    var _Game_Enemy_transform = Game_Enemy.prototype.transform;
    Game_Enemy.prototype.transform = function (enemyId) {
        if (!inBattle()) return _Game_Enemy_transform.apply(this, arguments);
        var fromId = this._enemyId;
        var before = summary(this);
        var result = _Game_Enemy_transform.apply(this, arguments);
        log('TRANSFORM Enemy[' + $gameTroop.members().indexOf(this) + '] enemyId ' +
            fromId + ' -> ' + enemyId + ' | states before: ' + before +
            ' | after: ' + summary(this), true);
        refreshCache(this);
        return result;
    };

    //-------------------------------------------------------------------------
    // Unexplained change detection (runs once per frame in battle)
    //-------------------------------------------------------------------------
    var _Scene_Battle_update = Scene_Battle.prototype.update;
    Scene_Battle.prototype.update = function () {
        _Scene_Battle_update.call(this);
        if (detectUnexplained && inBattle()) diffAll();
    };
})();