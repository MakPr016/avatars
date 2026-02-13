import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useGraph, useLoader } from '@react-three/fiber'
import { useAnimations, useFBX, useGLTF } from '@react-three/drei'
import { SkeletonUtils } from 'three-stdlib'
import { useControls } from 'leva'
import * as THREE from "three";

const corresponding = {
  // Rhubarb → Ready Player Me (Oculus) Viseme
  A: "viseme_PP",   // Closed mouth — P, B, M sounds
  B: "viseme_kk",   // Slightly open, clenched teeth — K, G, S sounds
  C: "viseme_I",    // Wider mouth — D, S, T sounds
  D: "viseme_AA",   // Open mouth — vowel "ah"
  E: "viseme_O",    // Rounded open mouth — vowel "oh"
  F: "viseme_U",    // Rounded tight mouth — vowel "ooh/oo"
  G: "viseme_FF",   // Lip/teeth contact — F, V sounds
  H: "viseme_TH",   // Tongue between teeth — TH sounds
  X: "viseme_sil",  // Silence / idle / rest position
};

export function Professor(props) {

  const { playAudio, script, currAnimation } = useControls({
    playAudio: false,
    script: {
      value: "welcome",
      options: ['welcome', 'linear', 'blackholes', 'pythoagoras']
    },
    currAnimation: {
      value: "Idle",
      options: ['Idle', 'Talk1', 'Talk2', 'Angry']
    }
  })

  const { scene } = useGLTF('/avatars/target.glb')
  const clone = React.useMemo(() => SkeletonUtils.clone(scene), [scene])
  const { nodes, materials } = useGraph(clone)

  const { animations: idleAnimation } = useFBX("/animations/Idle.fbx")
  const { animations: talkAnimation1 } = useFBX("/animations/Talking.fbx")
  const { animations: talkAnimation2 } = useFBX("/animations/Talking_2.fbx")
  const { animations: angryAnimation } = useFBX("/animations/Angry.fbx")

  idleAnimation[0].name = "Idle";
  talkAnimation1[0].name = "Talk1";
  talkAnimation2[0].name = "Talk2";
  angryAnimation[0].name = "Angry";

  const [animation, setAnimation] = useState("Idle");

  const group = useRef();

  const clips = useMemo(() => (
    [idleAnimation[0], talkAnimation1[0], talkAnimation2[0], angryAnimation[0]].filter(Boolean)
  ), [idleAnimation, talkAnimation1, talkAnimation2, angryAnimation])

  const { actions } = useAnimations(clips, group)


  const audio = useMemo(() => new Audio(`/audios/${script}.mp3`), [script]);
  const jsonFile = useLoader(THREE.FileLoader, `/outputs/${script}.json`);
  const lipsync = JSON.parse(jsonFile);

  useFrame(() => {
    const currentAudioTime = audio.currentTime;

    if (audio.paused || audio.ended) {
      setAnimation("Idle");
    }

    Object.values(corresponding).forEach((value) => {
      nodes.Wolf3D_Head.morphTargetInfluences[nodes.Wolf3D_Head.morphTargetDictionary[value]] = 0;
      nodes.Wolf3D_Teeth.morphTargetInfluences[nodes.Wolf3D_Teeth.morphTargetDictionary[value]] = 0;
    })

    for (let i = 0; i < lipsync.mouthCues.length; i++) {
      const mouthCue = lipsync.mouthCues[i];

      if (currentAudioTime >= mouthCue.start && currentAudioTime <= mouthCue.end) {
        nodes.Wolf3D_Head.morphTargetInfluences[nodes.Wolf3D_Head.morphTargetDictionary[corresponding[mouthCue.value]]] = 1;
        nodes.Wolf3D_Teeth.morphTargetInfluences[nodes.Wolf3D_Teeth.morphTargetDictionary[corresponding[mouthCue.value]]] = 1;
      }

    }
  })

  useEffect(() => {
    if (playAudio) {
      console.log(audio)
      audio.play();
    } else {
      audio.pause();
    }

    return () => {
      audio.pause();
      audio.currentTime = 0;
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
    <group {...props} dispose={null}>
      <primitive object={nodes.Hips} />
      <skinnedMesh geometry={nodes.Wolf3D_Hair.geometry} material={materials.Wolf3D_Hair} skeleton={nodes.Wolf3D_Hair.skeleton} />
      <skinnedMesh geometry={nodes.Wolf3D_Body.geometry} material={materials.Wolf3D_Body} skeleton={nodes.Wolf3D_Body.skeleton} />
      <skinnedMesh geometry={nodes.Wolf3D_Outfit_Bottom.geometry} material={materials.Wolf3D_Outfit_Bottom} skeleton={nodes.Wolf3D_Outfit_Bottom.skeleton} />
      <skinnedMesh geometry={nodes.Wolf3D_Outfit_Footwear.geometry} material={materials.Wolf3D_Outfit_Footwear} skeleton={nodes.Wolf3D_Outfit_Footwear.skeleton} />
      <skinnedMesh geometry={nodes.Wolf3D_Outfit_Top.geometry} material={materials.Wolf3D_Outfit_Top} skeleton={nodes.Wolf3D_Outfit_Top.skeleton} />
      <skinnedMesh name="EyeLeft" geometry={nodes.EyeLeft.geometry} material={materials.Wolf3D_Eye} skeleton={nodes.EyeLeft.skeleton} morphTargetDictionary={nodes.EyeLeft.morphTargetDictionary} morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences} />
      <skinnedMesh name="EyeRight" geometry={nodes.EyeRight.geometry} material={materials.Wolf3D_Eye} skeleton={nodes.EyeRight.skeleton} morphTargetDictionary={nodes.EyeRight.morphTargetDictionary} morphTargetInfluences={nodes.EyeRight.morphTargetInfluences} />
      <skinnedMesh name="Wolf3D_Head" geometry={nodes.Wolf3D_Head.geometry} material={materials.Wolf3D_Skin} skeleton={nodes.Wolf3D_Head.skeleton} morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary} morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences} />
      <skinnedMesh name="Wolf3D_Teeth" geometry={nodes.Wolf3D_Teeth.geometry} material={materials.Wolf3D_Teeth} skeleton={nodes.Wolf3D_Teeth.skeleton} morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary} morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences} />
    </group>
  )
}

useGLTF.preload('/avatars/target.glb')
