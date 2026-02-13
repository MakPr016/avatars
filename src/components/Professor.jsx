import React, { useEffect, useMemo, useRef } from 'react'
import { useGraph } from '@react-three/fiber'
import { useAnimations, useFBX, useGLTF } from '@react-three/drei'
import { SkeletonUtils } from 'three-stdlib'
import { useControls } from 'leva'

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

  const audio = useMemo(() => new Audio(`/audios/${script}.mp3`), [script])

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

  const { scene } = useGLTF('/avatars/professorK1.glb')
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

  const group = useRef();

  const clips = useMemo(() => (
    [idleAnimation[0], talkAnimation1[0], talkAnimation2[0], angryAnimation[0]].filter(Boolean)
  ), [idleAnimation, talkAnimation1, talkAnimation2, angryAnimation])

  useEffect(() => {
    console.log(nodes.Wolf3D_Head.morphTargetDictionary)
    nodes.Wolf3D_Head.morphTargetInfluences[nodes.Wolf3D_Head.morphTargetDictionary['mouthOpen']] = 1
  }, [])

  const { actions } = useAnimations(clips, group)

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
    <group {...props} dispose={null} ref={group}>
      <primitive object={nodes.Hips} />
      <skinnedMesh
        geometry={nodes.Wolf3D_Hair.geometry}
        material={materials.Wolf3D_Hair}
        skeleton={nodes.Wolf3D_Hair.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Glasses.geometry}
        material={materials.Wolf3D_Glasses}
        skeleton={nodes.Wolf3D_Glasses.skeleton}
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
        morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences} />
      <skinnedMesh
        name="EyeRight"
        geometry={nodes.EyeRight.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeRight.skeleton}
        morphTargetDictionary={nodes.EyeRight.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeRight.morphTargetInfluences} />
      <skinnedMesh
        name="Wolf3D_Head"
        geometry={nodes.Wolf3D_Head.geometry}
        material={materials.Wolf3D_Skin}
        skeleton={nodes.Wolf3D_Head.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences} />
      <skinnedMesh
        name="Wolf3D_Teeth"
        geometry={nodes.Wolf3D_Teeth.geometry}
        material={materials.Wolf3D_Teeth}
        skeleton={nodes.Wolf3D_Teeth.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary} morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences}
      />
    </group>
  )
}

useGLTF.preload('/avatars/professorK1.glb')
