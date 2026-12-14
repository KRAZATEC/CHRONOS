import { useEffect, useRef, useState } from "react";
import type * as Cesium from "cesium";
import { geo, resolveUrl, type View, type Manifest } from "./state";

declare global {
  interface Window {
    Cesium: typeof Cesium;
    CESIUM_BASE_URL: string;
  }
}
let loading: Promise<typeof Cesium> | undefined;
function runtime() {
  return (loading ??= new Promise((resolve, reject) => {
    if (!document.createElement("canvas").getContext("webgl2")) return reject();
    window.CESIUM_BASE_URL = "/cesium/";
    const s = document.createElement("script");
    s.src = "/cesium/Cesium.js";
    s.onload = () => resolve(window.Cesium);
    s.onerror = reject;
    document.head.append(s);
  }));
}
type Props = {
  m: Manifest;
  root: string;
  v: View;
  left: string;
  right: string;
  overlay?: string;
  fail: () => void;
  size: string;
};
export default function Globe({
  m,
  root,
  v,
  left,
  right,
  overlay,
  fail,
  size,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [viewer, set] = useState<Cesium.CesiumWidget>();
  const [ready, show] = useState(false);
  useEffect(() => {
    let dead = false,
      widget: Cesium.CesiumWidget | undefined;
    runtime()
      .then((C) => {
        if (dead || !host.current) return;
        C.CreditDisplay.cesiumCredit = new C.Credit("CesiumJS", true);
        widget = new C.CesiumWidget(host.current, {
          baseLayer: false,
          skyBox: false,
          skyAtmosphere: false,
          requestRenderMode: true,
          maximumRenderTimeChange: Infinity,
          msaaSamples: 1,
        });
        const scene = widget.scene;
        scene.screenSpaceCameraController.enableInputs = false;
        scene.globe.baseColor = C.Color.fromCssColorString("#18272b");
        scene.globe.showGroundAtmosphere = false;
        scene.backgroundColor = scene.globe.baseColor;
        scene.fog.enabled = false;
        scene.globe.maximumScreenSpaceError = 1.5;
        scene.renderError.addEventListener(fail);
        widget.canvas.addEventListener("webglcontextlost", fail);
        set(widget);
      })
      .catch(() => {
        if (!dead) fail();
      });
    return () => {
      dead = true;
      widget?.destroy();
    };
  }, [fail]);
  useEffect(() => {
    if (!viewer) return;
    const C = window.Cesium,
      scene = viewer.scene;
    const [lon, lat] = geo(v.x, v.y, m);
    viewer.resize();
    viewer.camera.setView({
      destination: C.Cartesian3.fromDegrees(
        lon,
        lat,
        v.span / (2 * Math.tan(Math.PI / 6)) / 1.0007,
      ),
      orientation: { heading: 0.01058, pitch: -Math.PI / 2, roll: 0 },
    });
    scene.requestRender();
  }, [viewer, v.x, v.y, v.span, size]);
  useEffect(() => {
    if (viewer) {
      viewer.scene.splitPosition = v.split;
      viewer.scene.requestRender();
    }
  }, [viewer, v.split]);
  useEffect(() => {
    if (!viewer) return;
    const C = window.Cesium,
      scene = viewer.scene;
    let active = true;
    show(false);
    const add = (template: string, split: Cesium.SplitDirection) => {
      const provider = new C.UrlTemplateImageryProvider({
        url: resolveUrl(root, template),
        minimumLevel: m.minZoom,
        maximumLevel: m.maxZoom,
        rectangle: C.Rectangle.fromDegrees(...m.extent),
        enablePickFeatures: false,
        hasAlphaChannel: true,
      });
      provider.errorEvent.addEventListener(() => {
        if (active) fail();
      });
      // Keep the published tile samples distinct at magnified scales.
      const layer = new C.ImageryLayer(provider, {
        magnificationFilter: C.TextureMagnificationFilter.NEAREST,
      });
      scene.imageryLayers.add(layer);
      layer.splitDirection = split;
    };
    add(left, C.SplitDirection.LEFT);
    add(right, C.SplitDirection.RIGHT);
    if (overlay) add(overlay, C.SplitDirection.NONE);
    let started = false;
    const remove = scene.globe.tileLoadProgressEvent.addEventListener(
      (n: number) => {
        if (n > 0) started = true;
        if (n === 0 && active && started) show(true);
      },
    );
    scene.requestRender();
    return () => {
      active = false;
      if (!viewer.isDestroyed()) {
        remove();
        scene.imageryLayers.removeAll();
      }
    };
  }, [viewer, m, root, left, right, overlay, fail]);
  return (
    <div ref={host} className={"globe" + (ready ? " ready" : "")} aria-hidden />
  );
}
