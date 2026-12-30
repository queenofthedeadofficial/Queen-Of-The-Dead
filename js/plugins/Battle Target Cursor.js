//=============================================================================
// Andrew_TargetCursors.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_TargetCursors = true;
var Andrew = Andrew || {};
Andrew.TargetCursors = Andrew.TargetCursors || {};
Andrew.TargetCursors.version = 1.00;

/*:
 * @plugindesc v1.00 Puts a cursor pair on every target during target
 * selection (front view). Needs TAA_GameCursor. Load below YEP plugins.
 * @author Andrew
 *
 * @param Enemy Gap
 * @desc Pixels between each cursor and an enemy's image. Negative overlaps.
 * @type number
 * @min -200
 * @default 0
 *
 * @param Actor Gap
 * @desc Pixels between each cursor and an actor's portrait.
 * @type number
 * @min -100
 * @default -12
 *
 * @help
 * While choosing a target, every battler the skill or item will hit gets a
 * cursor on each side. This replaces the usual list cursor on that screen.
 * Load below TAA_GameCursor and Andrew_CursorBesideText.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var params = PluginManager.parameters(filename);
    var enemyGap = Number(params['Enemy Gap'] || 0);
    var actorGap = Number(params['Actor Gap'] || -12);

    function install() {

        var _drawFace = Window_BattleStatus.prototype.drawFace;
        Window_BattleStatus.prototype.drawFace = function(name, index, x, y, width, height) {
            _drawFace.apply(this, arguments);
            var faceWidth = Window_Base._faceWidth;
            width = width || faceWidth;
            var left = Math.floor(x + Math.max(width - faceWidth, 0) / 2);
            var shown = Math.min(width, faceWidth);
            for (var i = 0; i < this.maxItems(); i++) {
                var rect = this.itemRect(i);
                var center = left + shown / 2;
                if (center >= rect.x && center < rect.x + rect.width) {
                    this._andrewTargetFaces = this._andrewTargetFaces || [];
                    this._andrewTargetFaces[i] = { left: left, width: shown };
                    break;
                }
            }
        };

        // Note when a cursor's bounce advances, so it is never advanced twice
        var _cursorUpdate = TAASpriteCursor.prototype.update;
        TAASpriteCursor.prototype.update = function(x, y, width) {
            if (width !== undefined) {
                var scene = SceneManager._scene;
                this._andrewTick = scene && scene._andrewDrawCount;
            }
            _cursorUpdate.apply(this, arguments);
        };

        function selectionWindow(scene) {
            var actor = scene._actorWindow;
            var enemy = scene._enemyWindow;
            if (actor && actor.active) return actor;
            if (enemy && enemy.active) return enemy;
            return null;
        }

        function findTargets(scene) {
            var win = selectionWindow(scene);
            if (!win || !BattleManager.isInputting()) return [];
            var action = BattleManager.inputtingAction();
            var subject = BattleManager.actor();
            var forActors = win === scene._actorWindow;
            var list = [];
            if (action && action.item()) {
                if (action.isForUser()) {
                    list = [subject];
                } else if (action.isForAll() || action.isForRandom()) {
                    var unit = action.isForOpponent() ? $gameTroop : $gameParty;
                    list = action.isForDeadFriend() ?
                        unit.deadMembers() : unit.aliveMembers();
                } else {
                    list = [forActors ? win.actor() : win.enemy()];
                }
            }
            // Also anything the battle engine marks as selected (extra scopes)
            $gameParty.battleMembers().concat($gameTroop.members())
                .forEach(function(b) {
                    if (b.isSelected() && list.indexOf(b) < 0) list.push(b);
                });
            return list.filter(function(b) {
                return !!b && b.isAppeared();
            });
        }

        // Screen position of a target: left edge, right edge, centre height
        function locate(scene, battler) {
            if (battler.isActor()) {
                var win = scene._actorWindow.visible ?
                    scene._actorWindow : scene._statusWindow;
                var index = $gameParty.battleMembers().indexOf(battler);
                if (index < 0) return null;
                var rect = win.itemRect(index);
                var face = (win._andrewTargetFaces || [])[index] ||
                    { left: rect.x, width: rect.width };
                var pad = win.standardPadding();
                var left = -win.canvasToLocalX(0) + pad + face.left;
                return {
                    left: left,
                    right: left + face.width,
                    y: -win.canvasToLocalY(0) + pad + rect.y + rect.height / 2,
                    gap: actorGap
                };
            }
            var sprite = scene._spriteset._enemySprites.filter(function(s) {
                return s._enemy === battler;
            })[0];
            if (!sprite || !sprite.bitmap || !sprite.width) return null;
            var tx = sprite.worldTransform.tx;
            var ty = sprite.worldTransform.ty;
            return {
                left: tx - sprite.width * sprite.anchor.x,
                right: tx + sprite.width * (1 - sprite.anchor.x),
                y: ty - sprite.height * (sprite.anchor.y - 0.5),
                gap: enemyGap
            };
        }

        function createSprite(scene, slot, mirrored) {
            var sprite = new Sprite();
            sprite.alpha = 0;
            sprite.updateTransform = function() {
                this.alpha = 0;
                var source = scene._taaGameCursor;
                var battler = (scene._andrewTargets || [])[slot];
                var at = battler && source && source.bitmap &&
                    locate(scene, battler);
                if (at) {
                    // If no window moved the bounce on this frame, do it here
                    if (source._andrewTick !== scene._andrewDrawCount) {
                        var shown = source.visible;
                        source.visible = true;
                        source.update(0, 0, 1, 1);
                        source.visible = shown;
                    }
                    var turned = Math.abs(Math.sin(source.rotation)) > 0.7;
                    var width = turned ? source.height : source.width;
                    var a = source.anchor.x;
                    var x = at.left - at.gap - width * (1 - a) +
                        ((source._currentX - source._centerX) || 0);
                    this.bitmap = source.bitmap;
                    this.anchor.x = a;
                    this.anchor.y = source.anchor.y;
                    this.scale.x = mirrored ? -source.scale.x : source.scale.x;
                    this.scale.y = source.scale.y;
                    this.rotation = mirrored ? -source.rotation : source.rotation;
                    this.x = mirrored ?
                        Math.min(at.left + at.right - x, Graphics.width - width * a) :
                        Math.max(x, width * a);
                    this.y = at.y + ((source._currentY - source._centerY) || 0);
                    this.alpha = 1;
                }
                Sprite.prototype.updateTransform.call(this);
            };
            return sprite;
        }

        function arrange(scene) {
            scene._andrewDrawCount = (scene._andrewDrawCount || 0) + 1;
            var source = scene._taaGameCursor;
            if (!source) return;
            scene._andrewTargets = findTargets(scene);

            // The list cursor would only duplicate the target cursors
            var normal = scene._andrewTargets.length === 0;
            source.renderable = normal;
            if (source._andrewMirror) source._andrewMirror.renderable = normal;

            var pool = scene._andrewTargetSprites =
                scene._andrewTargetSprites || [];
            while (pool.length < scene._andrewTargets.length * 2) {
                var sprite = createSprite(scene, Math.floor(pool.length / 2),
                    pool.length % 2 === 1);
                pool.push(sprite);
                scene.addChild(sprite);
            }
            // Keep them above the windows
            var layer = scene.children.indexOf(scene._windowLayer);
            pool.forEach(function(s) {
                if (scene.children.indexOf(s) < layer) scene.addChild(s);
            });
        }

        var own = Scene_Battle.prototype.hasOwnProperty('updateTransform') ?
            Scene_Battle.prototype.updateTransform : null;
        Scene_Battle.prototype.updateTransform = function() {
            arrange(this);
            (own || Scene_Base.prototype.updateTransform).apply(this, arguments);
        };
    }

    var _bootStart = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        install();
        _bootStart.call(this);
    };

})();