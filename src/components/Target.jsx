import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame, useGraph } from '@react-three/fiber'
import { useAnimations, useFBX, useGLTF } from '@react-three/drei'
import { SkeletonUtils } from 'three-stdlib'
import { useControls } from 'leva'
import * as THREE from 'three'


const MOUTH_MIN = 0.05
const MOUTH_MAX = 1.20


const VISEME_TARGETS = [
  'viseme_sil',
  'viseme_PP',
  'viseme_FF',
  'viseme_TH',
  'viseme_DD',
  'viseme_kk',
  'viseme_CH',
  'viseme_SS',
  'viseme_nn',
  'viseme_RR',
  'viseme_aa',
  'viseme_E',
  'viseme_I',
  'viseme_O',
  'viseme_U',
]


const FREQUENCY_BANDS = [
  { viseme: 'viseme_sil', minHz: 0,     maxHz: 80    },
  { viseme: 'viseme_PP',  minHz: 80,    maxHz: 300   },
  { viseme: 'viseme_nn',  minHz: 300,   maxHz: 500   },
  { viseme: 'viseme_aa',  minHz: 500,   maxHz: 800   },
  { viseme: 'viseme_O',   minHz: 800,   maxHz: 1100  },
  { viseme: 'viseme_E',   minHz: 1100,  maxHz: 1500  },
  { viseme: 'viseme_I',   minHz: 1500,  maxHz: 2000  },
  { viseme: 'viseme_U',   minHz: 2000,  maxHz: 2500  },
  { viseme: 'viseme_FF',  minHz: 2500,  maxHz: 3500  },
  { viseme: 'viseme_TH',  minHz: 3500,  maxHz: 4500  },
  { viseme: 'viseme_SS',  minHz: 4500,  maxHz: 6000  },
  { viseme: 'viseme_CH',  minHz: 6000,  maxHz: 7500  },
  { viseme: 'viseme_kk',  minHz: 7500,  maxHz: 9000  },
  { viseme: 'viseme_DD',  minHz: 9000,  maxHz: 11000 },
  { viseme: 'viseme_RR',  minHz: 11000, maxHz: 16000 },
]


const audioNodeCache = new WeakMap()


function getOrCreateAudioNodes(audioElement) {
  if (audioNodeCache.has(audioElement)) {
    return audioNodeCache.get(audioElement)
  }

  const ctx      = new AudioContext()
  const source   = ctx.createMediaElementSource(audioElement)
  const analyser = ctx.createAnalyser()

  analyser.fftSize               = 2048
  analyser.smoothingTimeConstant = 0.6

  source.connect(analyser)
  analyser.connect(ctx.destination)

  const nodes = {
    ctx,
    analyser,
    dataArray: new Uint8Array(analyser.frequencyBinCount),
  }

  audioNodeCache.set(audioElement, nodes)

  return nodes
}


function useAudioVisemes(audioElement) {
  const smoothedRef = useRef(new Float32Array(15).fill(0))
  const nodesRef    = useRef(null)

  useEffect(() => {
    if (!audioElement) return
    nodesRef.current = getOrCreateAudioNodes(audioElement)
  }, [audioElement])

  const getWeights = () => {
    const cached = nodesRef.current

    if (!cached) return smoothedRef.current

    const { ctx, analyser, dataArray } = cached

    if (ctx.state === 'suspended') {
      ctx.resume()
    }

    analyser.getByteFrequencyData(dataArray)

    const binCount    = dataArray.length
    const binWidth    = ctx.sampleRate / (binCount * 2)
    const raw         = new Float32Array(15)
    let   totalEnergy = 0
    let   dominantIdx = 0
    let   dominantVal = 0

    FREQUENCY_BANDS.forEach(({ minHz, maxHz }, i) => {
      const startBin = Math.floor(minHz / binWidth)
      const endBin   = Math.min(Math.ceil(maxHz / binWidth), binCount - 1)
      let   sum   = 0
      let   count = 0

      for (let b = startBin; b <= endBin; b++) {
        sum += dataArray[b]
        count++
      }

      const avg   = count > 0 ? sum / count : 0
      raw[i]      = avg / 255
      totalEnergy += raw[i]

      if (raw[i] > dominantVal) {
        dominantVal = raw[i]
        dominantIdx = i
      }
    })

    const output = new Float32Array(15).fill(0)

    if (totalEnergy < 0.05) {
      output[0] = 1.0
    } else {
      output[dominantIdx] = MOUTH_MIN + dominantVal * (MOUTH_MAX - MOUTH_MIN)
    }

    const LERP = 0.2

    for (let i = 0; i < 15; i++) {
      smoothedRef.current[i] += (output[i] - smoothedRef.current[i]) * LERP
    }

    return smoothedRef.current
  }

  return getWeights
}


export function Professor(props) {

  const { playAudio, script, currAnimation } = useControls({
    playAudio: false,
    script: {
      value: 'welcome',
      options: ['welcome', 'linear', 'blackholes', 'pythoagoras'],
    },
    currAnimation: {
      value: 'Idle',
      options: ['Idle', 'Talk1', 'Talk2', 'Angry'],
    },
  })

  const { scene }            = useGLTF('/avatars/target.glb')
  const clone                = useMemo(() => SkeletonUtils.clone(scene), [scene])
  const { nodes, materials } = useGraph(clone)

  const { animations: idleAnimation  } = useFBX('/animations/Idle.fbx')
  const { animations: talkAnimation1 } = useFBX('/animations/Talking.fbx')
  const { animations: talkAnimation2 } = useFBX('/animations/Talking_2.fbx')
  const { animations: angryAnimation } = useFBX('/animations/Angry.fbx')

  idleAnimation[0].name  = 'Idle'
  talkAnimation1[0].name = 'Talk1'
  talkAnimation2[0].name = 'Talk2'
  angryAnimation[0].name = 'Angry'

  const group = useRef()

  const clips = useMemo(
    () => [idleAnimation[0], talkAnimation1[0], talkAnimation2[0], angryAnimation[0]].filter(Boolean),
    [idleAnimation, talkAnimation1, talkAnimation2, angryAnimation]
  )

  const { actions } = useAnimations(clips, group)

  const audio = useMemo(() => new Audio(`/audios/${script}.mp3`), [script])

  const getVisemeWeights = useAudioVisemes(audio)

  useFrame(() => {
    const weights = getVisemeWeights()

    VISEME_TARGETS.forEach((name, i) => {
      const headIdx  = nodes.Wolf3D_Head.morphTargetDictionary[name]
      const teethIdx = nodes.Wolf3D_Teeth.morphTargetDictionary[name]

      if (headIdx  !== undefined) nodes.Wolf3D_Head.morphTargetInfluences[headIdx]   = weights[i]
      if (teethIdx !== undefined) nodes.Wolf3D_Teeth.morphTargetInfluences[teethIdx] = weights[i]
    })
  })

  useEffect(() => {
    if (playAudio) {
      audio.play()
    } else {
      audio.pause()
    }

    return () => {
      audio.pause()
      audio.currentTime = 0
    }
  }, [playAudio, audio])

  useEffect(() => {
    if (!actions) return undefined

    const nextAction = actions[currAnimation]

    if (!nextAction) {
      const fallback = Object.values(actions)[0]
      if (fallback) {
        fallback.reset().fadeIn(0.5).play()
        return () => fallback.fadeOut(0.5)
      }
      return undefined
    }

    nextAction.reset().fadeIn(0.5).play()
    return () => nextAction.fadeOut(0.5)
  }, [actions, currAnimation])

  return (
    <group ref={group} {...props} dispose={null}>
      <primitive object={nodes.Hips} />
      <skinnedMesh
        geometry={nodes.Wolf3D_Hair.geometry}
        material={materials.Wolf3D_Hair}
        skeleton={nodes.Wolf3D_Hair.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Body.geometry}
        material={materials.Wolf3D_Body}
        skeleton={nodes.Wolf3D_Body.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Bottom.geometry}
        material={materials.Wolf3D_Outfit_Bottom}
        skeleton={nodes.Wolf3D_Outfit_Bottom.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Footwear.geometry}
        material={materials.Wolf3D_Outfit_Footwear}
        skeleton={nodes.Wolf3D_Outfit_Footwear.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Top.geometry}
        material={materials.Wolf3D_Outfit_Top}
        skeleton={nodes.Wolf3D_Outfit_Top.skeleton}
      />
      <skinnedMesh
        name="EyeLeft"
        geometry={nodes.EyeLeft.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeLeft.skeleton}
        morphTargetDictionary={nodes.EyeLeft.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences}
      />
      <skinnedMesh
        name="EyeRight"
        geometry={nodes.EyeRight.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeRight.skeleton}
        morphTargetDictionary={nodes.EyeRight.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeRight.morphTargetInfluences}
      />
      <skinnedMesh
        name="Wolf3D_Head"
        geometry={nodes.Wolf3D_Head.geometry}
        material={materials.Wolf3D_Skin}
        skeleton={nodes.Wolf3D_Head.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences}
      />
      <skinnedMesh
        name="Wolf3D_Teeth"
        geometry={nodes.Wolf3D_Teeth.geometry}
        material={materials.Wolf3D_Teeth}
        skeleton={nodes.Wolf3D_Teeth.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences}
      />
    </group>
  )
}

useGLTF.preload('/avatars/target.glb')