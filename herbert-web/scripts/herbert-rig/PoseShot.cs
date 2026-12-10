// Run by render_unity.py inside a throwaway copy of the Unity project (never
// the real one): renders Herbert exactly as Unity draws him (bone-deformed
// sprites, first frame of the idle animation), in the prefab's own space and
// framed like the web canvas. Each layer is drawn on black and on white so the
// script can recover its transparency.
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class PoseShot
{
    static readonly string[] Face = { "Head", "Eyes", "Nose", "Mouth" };
    static Transform herbert;
    static int ticks;

    static string Env(string name) => System.Environment.GetEnvironmentVariable(name);
    static float Num(string name) => float.Parse(Env(name), System.Globalization.CultureInfo.InvariantCulture);

    public static void Run()
    {
        var scene = EditorSceneManager.OpenScene("Assets/Scenes/HebertVisualNovel.unity");
        herbert = scene.GetRootGameObjects()
            .SelectMany(r => r.GetComponentsInChildren<Transform>(true))
            .First(t => t.name == "Herbert");
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Scenes/Herbert.prefab").transform;
        herbert.SetParent(null, false);
        herbert.localPosition = prefab.localPosition;
        herbert.localRotation = prefab.localRotation;
        herbert.localScale = prefab.localScale;
        foreach (var root in scene.GetRootGameObjects())
            if (root.transform != herbert) root.SetActive(false);

        // Only the body is posed by the idle clip; the face stays on its resting sprites.
        var body = herbert.GetComponent<Animator>();
        var controller = (AnimatorController)body.runtimeAnimatorController;
        ((AnimationClip)controller.layers[0].stateMachine.defaultState.motion).SampleAnimation(herbert.gameObject, 0f);
        foreach (var a in herbert.GetComponentsInChildren<Animator>(true)) a.enabled = false;

        EditorApplication.update += Tick;
    }

    // Give the sprite skins a few player loops to deform before drawing.
    static void Tick()
    {
        EditorApplication.QueuePlayerLoopUpdate();
        if (++ticks < 60) return;
        EditorApplication.update -= Tick;
        try
        {
            float x0 = Num("X0"), x1 = Num("X1"), y0 = Num("Y0"), y1 = Num("Y1");
            var cam = new GameObject("shot").AddComponent<Camera>();
            cam.orthographic = true;
            cam.orthographicSize = (y1 - y0) / 2f;
            cam.transform.position = new Vector3((x0 + x1) / 2f, (y0 + y1) / 2f, -50f);
            cam.clearFlags = CameraClearFlags.SolidColor;
            var renderers = herbert.GetComponentsInChildren<SpriteRenderer>(true);
            foreach (var layer in new[] { "body", "head" })
            {
                foreach (var r in renderers) r.forceRenderingOff = Face.Contains(r.name) != (layer == "head");
                foreach (var (suffix, color) in new[] { ("black", Color.black), ("white", Color.white) })
                {
                    cam.backgroundColor = color;
                    Shoot(cam, (int)Num("W"), (int)Num("H"), $"{layer}_{suffix}.png");
                }
            }
            EditorApplication.Exit(0);
        }
        catch (System.Exception e)
        {
            Debug.LogException(e);
            EditorApplication.Exit(1);
        }
    }

    static void Shoot(Camera cam, int w, int h, string file)
    {
        var rt = new RenderTexture(w, h, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        cam.targetTexture = rt;
        cam.Render();
        RenderTexture.active = rt;
        var tex = new Texture2D(w, h, TextureFormat.RGBA32, false);
        tex.ReadPixels(new Rect(0, 0, w, h), 0, 0);
        tex.Apply();
        File.WriteAllBytes(Path.Combine(Env("OUT"), file), tex.EncodeToPNG());
        cam.targetTexture = null;
        RenderTexture.active = null;
    }
}
