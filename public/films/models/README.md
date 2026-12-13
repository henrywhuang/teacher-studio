# 老師動畫模型

每個 GLB 都能獨立匯入。檔內包含一段動畫、99 個骨架節點、蒙皮、局部變形、材質和 PNG 貼圖，採用 glTF 2.0 標準，不依賴外部檔案、特製著色器或壓縮解碼器。座標單位為公尺，Y 軸向上，角色朝向 +Z。各段均為無聲動畫。

| 檔案 | 演出 | 秒數 | 30 fps 取樣 | 大小 |
| --- | --- | ---: | ---: | ---: |
| [Speech.glb](Speech.glb) | 西裝、微笑、眨眼和發音 | 7.2 | 216 | 46.62 MB |
| [Goddess.glb](Goddess.glb) | 女神式展臂 | 5 | 151 | 30.28 MB |
| [Warrior.glb](Warrior.glb) | 戰士二式 | 5 | 151 | 29.96 MB |
| [WarriorShort.glb](WarriorShort.glb) | 戰士二式，縮步 | 5 | 151 | 29.24 MB |
| [Chair.glb](Chair.glb) | 椅子式起身伸展 | 5 | 151 | 29.49 MB |

## 播放與編輯

在 Blender 選「檔案 → 匯入 → glTF 2.0」。建議在匯入前把場景設為 30 fps。說話版的最後一個姿勢保留至 7.2 秒，瑜伽各段的第 151 個取樣落在第 5 秒。各動作保留關節父子關係、每頂點最多四個骨骼權重及局部修正。原 Blender 工程的 IK 求解器、衣櫥、風場和驅動器不會隨 GLB 執行。

**手動對嘴**使用 Speech 的 Face 形態鍵。Blender 匯入時可能會自動加上編號。前往第 0 秒，停止並解除範例動作對面部形態鍵的控制，讓下顎與舌部骨骼保持這一格的中立位置。把 Face 的形態鍵歸零，即為自然閉口。接著為下列滑桿設定 0 到 1 之間的關鍵幀。相鄰口型可交叉淡入淡出，建議兩者權重合計不超過 1。

| 鍵名 | 用途 |
| --- | --- |
| Viseme_Smile | 微笑 |
| Viseme_MBP | 雙唇閉合 |
| Viseme_FV | 下唇接近上齒 |
| Viseme_LTD | 舌尖抬起 |
| Viseme_A、Viseme_E、Viseme_I | 開口與展唇 |
| Viseme_O、Viseme_U | 兩種圓唇 |

範例演出由下顎、舌頭骨鏈和局部形態鍵共同驅動。上表的手動口型已包含相應的下齒與舌位。若同時繼續播放範例，嘴型會被動畫覆寫或重複疊加。保留原片時可先複製工程。

## 播放器相容性

模型使用金屬度與粗糙度材質，請在播放器中提供環境光或攝影棚照明。皮膚使用 1920 × 2304 的原始烘焙貼圖，髮絲與布料用立體網格、紋理和頂點色。光源、色彩管理及像素取樣會影響膚色、眼皮和細髮的呈現。部分播放軟體忽略動態頂點顏色，閉眼時眼妝可能保留較多。正裝約 67.6 萬個三角形，瑜伽裝約 59.3 萬個，適合支援蒙皮與多重形態鍵的播放器。

Three.js 使用 GLTFLoader 與 AnimationMixer。若相機緊跟角色臉部，請在載入後停用蒙皮分件的視錐裁切，或在姿勢改變後重新計算包圍球。特別是椅子式起身時，沿用首幀範圍可能讓眼球被誤裁。下方程式也示範如何以手動口型取代播放中的發音。

```js
const mixer = new THREE.AnimationMixer(gltf.scene)
const take = mixer.clipAction(gltf.animations[0])
const face = []
gltf.scene.traverse(object => {
  if (object.isSkinnedMesh) object.frustumCulled = false
  if (object.morphTargetDictionary?.Viseme_A !== undefined) face.push(object)
})
take.play() // 每幀呼叫 mixer.update(deltaSeconds)

function setViseme(weights) {
  take.reset().play()
  mixer.setTime(0)
  take.paused = true
  for (const part of face) {
    const values = part.morphTargetInfluences
    values.fill(0)
    for (const [name, value] of Object.entries(weights)) {
      const i = part.morphTargetDictionary['Viseme_' + name]
      if (i !== undefined) values[i] = Math.max(0, Math.min(1, value))
    }
  }
}
// setViseme({ O: 0.65, U: 0.35 })
```

## 驗證結果

五個檔案均通過 Khronos glTF Validator，錯誤及警告均為零。各檔有一項資訊提示，說明保留的皮膚貼圖尺寸不是 2 的次方。已用 Blender 5.1 原生匯入並由 Three.js 載入實際演出，另從成品二進位重算世界座標。下列誤差以毫米計算。

| 動作 | 全身頂點均方根誤差 | 最大頂點差 | 最大頭臉表面差 |
| --- | ---: | ---: | ---: |
| Speech | 0.00522 | 0.22168 | 0.18050 |
| Goddess | 0.00874 | 0.27579 | 0.04336 |
| Warrior | 0.00928 | 0.27613 | 0.02348 |
| WarriorShort | 0.00857 | 0.21771 | 0.02345 |
| Chair | 0.00902 | 0.18937 | 0.04209 |

這些數值衡量匯出保真度。頭臉使用 Blender 逐格求值並轉移至相同網格，衣物與肢體使用網頁版同一層級的動作資料。共檢查 820 個原始取樣時刻，含不同材質邊界的重複頂點。數值不涵蓋原畫造型差、色差、即時風場或任意新動作的穿插。
