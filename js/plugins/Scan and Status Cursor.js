//=============================================================================
// Andrew_ScanStatusCursor.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_ScanStatusCursor = true;
var Andrew = Andrew || {};
Andrew.ScanStatusCursor = Andrew.ScanStatusCursor || {};
Andrew.ScanStatusCursor.version = 1.00;

/*:
 * @plugindesc v1.00 Cursors around the selected enemy name (enemy scan) and
 * actor portrait (party status) in battle. Needs TAA_GameCursor.
 * @author Andrew
 *
 * @param Name Gap
 * @desc Pixels between each cursor and the enemy's name.
 * @type number
 * @min -100
 * @default 4
 *
 * @param Portrait Gap
 * @desc Pixels between each cursor and the actor portrait.
 * @type number
 * @min -100
 * @default 0
 *
 * @help
 * For ADRI_InBattleEnemyStatus and YEP_X_InBattleStatus. Load below those,
 * TAA_GameCursor and the YEP plugins. The cursors use the image and bounce of
 * the TAA cursor on the state list.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var params = PluginManager.parameters(filename);
    var nameGap = Number(params['Name Gap'] || 4);
    var portraitGap = Number(params['Portrait Gap'] || 0);

    function install() {

        // Record where each enemy name is really drawn, so this also follows
        // plugins that center the names
        if (typeof Window_EnemyBattleStatus !== 'undefined') {
            var _drawItem = Window_EnemyBattleStatus.prototype.drawItem;
            Window_EnemyBattleStatus.prototype.drawItem = function(index) {
                var win = this;
                var contents = this.contents;
                var draw = contents.drawText;
                contents.drawText = function(text, x, y, maxWidth, height, align) {
                    var width = Math.min(this.measureTextWidth(text), maxWidth);
                    var left = x;
                    if (align === 'center') left += (maxWidth - width) / 2;
                    if (align === 'right') left += maxWidth - width;
                    win._andrewNames = win._andrewNames || [];
                    win._andrewNames[index] = { left: left, width: width };
                    draw.apply(this, arguments);
                };
                _drawItem.call(this, index);
                contents.drawText = draw;
            };
        }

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
                    this._andrewScanFaces = this._andrewScanFaces || [];
                    this._andrewScanFaces[i] = { left: left, width: shown };
                    break;
                }
            }
        };

        // The window, option and horizontal extent to surround, or null
        function findTarget(scene) {
            var list = scene._inBattleEnemyStateList;
            var win = scene._enemyStatusWindow;
            var index, found, gap;
            if (list && win && list.visible && list.active) {
                index = win.index();
                found = (win._andrewNames || [])[index];
                gap = nameGap;
            } else {
                list = scene._inBattleStateList;
                win = scene._statusWindow;
                if (!list || !list.visible || !list.active) return null;
                index = $gameParty.battleMembers().indexOf(list._battler);
                found = (win._andrewScanFaces || [])[index];
                gap = portraitGap;
            }
            if (index < 0 || !win.visible || !win.isOpen()) return null;
            var rect = win.itemRect(index);
            return { win: win, rect: rect, gap: gap, span: found ||
                { left: rect.x, width: rect.width } };
        }

        function createSprite(scene, mirrored) {
            var sprite = new Sprite();
            sprite.alpha = 0;
            sprite.updateTransform = function() {
                this.alpha = 0;
                var source = scene._taaGameCursor;
                var target = findTarget(scene);
                if (target && source && source.bitmap) {
                    var data = source.getCurrentCursorData();
                    var win = target.win;
                    var pad = win.standardPadding();
                    var originX = -win.canvasToLocalX(0) + pad;
                    var originY = -win.canvasToLocalY(0) + pad;
                    var turned = Math.abs(Math.sin(source.rotation)) > 0.7;
                    var width = turned ? source.height : source.width;
                    var a = source.anchor.x;
                    var bounceX = (source._currentX - source._centerX) || 0;
                    var bounceY = (source._currentY - source._centerY) || 0;
                    var offsetY = Number(data && data._offsetData &&
                        data._offsetData.y) || 0;
                    var left = originX + target.span.left;
                    var right = left + target.span.width;
                    var x = left - target.gap - width * (1 - a) + bounceX;

                    this.bitmap = source.bitmap;
                    this.anchor.x = a;
                    this.anchor.y = source.anchor.y;
                    this.scale.x = mirrored ? -source.scale.x : source.scale.x;
                    this.scale.y = source.scale.y;
                    this.rotation = mirrored ? -source.rotation : source.rotation;
                    this.x = mirrored ?
                        Math.min(left + right - x, Graphics.width - width * a) :
                        Math.max(x, width * a);
                    this.y = originY + target.rect.y + offsetY + bounceY +
                        Math.floor(target.rect.height / 2);
                    this.alpha = 1;
                }
                Sprite.prototype.updateTransform.call(this);
            };
            return sprite;
        }

        // The status windows sit directly on the scene, so keep above them
        function arrange(scene) {
            if (!scene._taaGameCursor) return;
            if (!scene._andrewScanCursors) {
                scene._andrewScanCursors =
                    [createSprite(scene, false), createSprite(scene, true)];
            }
            var top = Math.max.apply(null, [scene._windowLayer,
                scene._enemyStatusWindow, scene._inBattleStatusWindow
            ].map(function(win) {
                return scene.children.indexOf(win);
            }));
            var moved = false;
            scene._andrewScanCursors.forEach(function(sprite) {
                if (scene.children.indexOf(sprite) <= top) {
                    scene.addChild(sprite);
                    moved = true;
                }
            });
            var mouse = scene._taaGlobalCursor;
            if (moved && mouse && $gameSystem.isGlobalCursorEnabled()) {
                scene.addChild(mouse);
            }
        }

        var own = Scene_Battle.prototype.hasOwnProperty('updateTransform') ?
            Scene_Battle.prototype.updateTransform : null;
        Scene_Battle.prototype.updateTransform = function() {
            arrange(this);
            // Looked up each time, so other plugins' later hooks still run
            (own || Scene_Base.prototype.updateTransform).apply(this, arguments);
        };
    }

    var _bootStart = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        install();
        _bootStart.call(this);
    };

})();