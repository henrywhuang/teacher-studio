# 老師動畫 · 通用 GLB

每個檔案都可單獨播放，包含一段完整動作、99 個骨架節點、蒙皮、局部變形及內嵌 PNG 材質。檔案採 glTF 2.0，無需自訂著色器、解壓外掛或外部貼圖。模型使用公尺，Y 軸向上，角色面朝 +Z。動畫無聲。

| 模型 | 動作 | 秒 | 30 fps 取樣 | MB | 頂點均方根誤差 mm | 最大頂點差 mm | 最大頭臉差 mm |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Speech](Speech.glb) | 正裝發音 | 7.2 | 216 | 46.82 | 0.0051 | 0.2217 | 0.0234 |
| [Goddess](Goddess.glb) | 女神式 | 5 | 151 | 29.13 | 0.0083 | 0.2451 | 0.0429 |
| [Warrior](Warrior.glb) | 戰士二式 | 5 | 151 | 29.22 | 0.0094 | 0.2516 | 0.0225 |
| [WarriorShort](WarriorShort.glb) | 戰士二式 · 縮步 | 5 | 151 | 28.66 | 0.0087 | 0.2121 | 0.0224 |
| [Chair](Chair.glb) | 椅子式 | 5 | 151 | 28.74 | 0.0090 | 0.2580 | 0.0423 |

## 手動對嘴

開啟 Speech，將時間移至 0 秒，暫停範例，保留下顎與舌頭的中立骨架姿勢。若用 Blender 編輯，先在副本解除 Face 形態鍵上的範例動作。將 Face 的形態鍵歸零，角色會自然閉口。之後為這九個滑桿建立 0 到 1 之間的關鍵幀。相鄰兩口型可以交叉淡入淡出，權重合計建議不超過 1。

| 形態鍵 | 表演 |
| --- | --- |
| Viseme_Smile | 微笑，雙唇微張 |
| Viseme_MBP | 雙唇閉合 |
| Viseme_FV | 下唇接近上齒 |
| Viseme_LTD | 舌尖抬起 |
| Viseme_A、Viseme_E、Viseme_I | 開口與展唇 |
| Viseme_O、Viseme_U | 兩種不同開度的圓唇 |

範例動作本身用下顎骨、舌頭基部、中段與舌尖的三根控制骨與面部修正共同驅動。手動滑桿已包含相應的下齒與舌位，再疊加範例的顎舌動作可能重複位移。Blender 匯入後可能自動為 Face 加上編號。Three.js 可能將同一物件的材質拆成多個蒙皮分件，手動口型要同時設在所有具同名鍵的分件上。

## 瑜伽表情

四段瑜伽動作使用各自的展唇寬度。新版骨架的 Spread、LidLift.L 和 LidLift.R 會在相應蒙皮分件上同步變化。眼皮和睫毛的實際展開量會隨每側眨眼和抬眉控制自動調整，以下 LidLift 為姿勢原始設定。說話版則保留原有的發音動作，使用上表的人工口型。

| 動作 | Spread | LidLift | 最小口寬 mm | 最大口寬 mm | 眼瞼開度最大差 mm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Goddess | 0.43 | 1.00 | 62.155 | 63.116 | 0.0044 |
| Warrior | 0.29 | 0.01 | 60.832 | 61.793 | 0.0045 |
| WarriorShort | 0.29 | 0.01 | 60.832 | 61.793 | 0.0045 |
| Chair | 0.43 | 0.76 | 62.437 | 63.399 | 0.0057 |

口寬取自兩個濕唇角點的三維距離。眼瞼開度以頭部座標量測，與相同幀的 Blender 原始眼緣比較。使用其他動畫覆寫展唇或抬眼鍵時，須同步更新顱面、口腔或眼皮睫毛的同名鍵。

## 播放器

Blender 可透過「檔案 → 匯入 → glTF 2.0」打開。建議匯入前設為每秒 30 格。說話版保留最後一格至 7.2 秒。瑜伽動作的第 151 個取樣落在第 5 秒。每個模型包含原骨架的層級及演出結果，Blender 內的 IK、換衣、風場和驅動程式需要原始工程。

在 Three.js 中使用 GLTFLoader 與 AnimationMixer。對角色特寫，應在變形後更新每個分件的包圍球，或關閉蒙皮分件的視錐裁切。沿用最初姿勢的包圍球可能使抬頭後的眼睛被誤裁。

```js
const mixer = new THREE.AnimationMixer(gltf.scene)
const action = mixer.clipAction(gltf.animations[0])
const mouth = []
gltf.scene.traverse(part => {
  if (part.isSkinnedMesh) part.frustumCulled = false
  if (part.morphTargetDictionary?.Viseme_A !== undefined) mouth.push(part)
})
action.play()
// 每格播放時調用 mixer.update(deltaSeconds)

function setViseme(weights) {
  mixer.stopAllAction()
  for (const part of mouth) {
    const values = part.morphTargetInfluences
    values.fill(0)
    for (const [phoneme, weight] of Object.entries(weights)) {
      const i = part.morphTargetDictionary['Viseme_' + phoneme]
      if (i !== undefined) values[i] = Math.max(0, Math.min(1, weight))
    }
  }
}
// setViseme({ O: 0.65, U: 0.35 })
```

請為模型提供環境光或攝影棚光源。不同播放器的色彩管理、反光與抗鋸齒會影響膚色和細髮。部分播放器忽略動態頂點色，眨眼時的眼妝和圓唇時的色澤可能不同。網頁工作室另有專用的單絲濾波及皮膚光照。

## 核驗範圍

五檔均通過 Khronos glTF Validator，沒有錯誤或警告。每檔都保留膚色材質圖的 1920 × 2304 尺寸，因此有一項尺寸資訊提示。已在 Blender 5.1 重新匯入實測，並以 Three.js 檢查 45 個畫面。說話版的九個手動口型另有歸零、半程與全程測試。

表內差異來自成品 GLB 在 820 個原始取樣時刻的 270,609,028 筆世界座標比較，材質邊界會有重複頂點。臉部使用 Blender 逐格求值，肢體使用相同網格層級的執行資料，西裝袖窿與腰臀支撐取自原工程的布料控制。此測試衡量匯出誤差，無法推論原圖像素相似度或任意新動作的適配結果。

[檔案校驗碼](checksums.sha256)
