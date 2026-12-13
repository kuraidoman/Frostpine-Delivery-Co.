import * as THREE from 'three';
import type { CatDriverState } from '../types';

export interface CatDriverRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  legs: THREE.Mesh[];
  tailPivot: THREE.Group;
  carriedCrateMesh: THREE.Mesh;
  update: (state: CatDriverState, elapsed: number) => void;
}

export function createCatDriver(contactShadowTex: THREE.CanvasTexture): CatDriverRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furOrange = new THREE.MeshStandardMaterial({
    color: 0xd97d3a,
    roughness: 0.86,
    metalness: 0.02,
  });
  const furCream = new THREE.MeshStandardMaterial({
    color: 0xf6ede0,
    roughness: 0.88,
    metalness: 0.02,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xc94a3f,
    roughness: 0.78,
  });
  const beanieMat = new THREE.MeshStandardMaterial({
    color: 0x2f5241,
    roughness: 0.82,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.15,
    metalness: 0.2,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xf48fb1,
    roughness: 0.4,
  });

  // 1. Contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.35),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  // 2. Plump torso + cream chest belly
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.62), furOrange);
  torso.position.set(0, 0.58, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.12), furCream);
  chest.position.set(0, 0.55, 0.29);
  bodyGroup.add(chest);

  // 3. Cozy winter scarf around neck + trailing scarf tail
  const scarfRing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.56), scarfMat);
  scarfRing.position.set(0, 0.88, 0.04);
  scarfRing.castShadow = true;
  bodyGroup.add(scarfRing);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.08), scarfMat);
  scarfTail.position.set(0.18, 0.72, -0.26);
  scarfTail.rotation.x = 0.25;
  bodyGroup.add(scarfTail);

  // 4. Cat head + muzzle + pink nose + dark glossy eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.5), furOrange);
  head.position.set(0, 1.14, 0.06);
  head.castShadow = true;
  bodyGroup.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.14), furCream);
  muzzle.position.set(0, 1.06, 0.32);
  bodyGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.05), noseMat);
  nose.position.set(0, 1.11, 0.39);
  bodyGroup.add(nose);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eye.position.set(side * 0.14, 1.18, 0.31);
    bodyGroup.add(eye);
  }

  // 5. Pointed cat ears + warm green delivery cap between ears
  const earGeo = new THREE.ConeGeometry(0.11, 0.22, 4);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, furOrange);
    ear.position.set(side * 0.19, 1.46, 0.04);
    ear.rotation.y = Math.PI / 4;
    ear.rotation.z = -side * 0.14;
    ear.castShadow = true;
    bodyGroup.add(ear);
  }

  const beanie = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 10), beanieMat);
  beanie.position.set(0, 1.41, 0.04);
  bodyGroup.add(beanie);

  // 6. Four animated paws/legs
  const legs: THREE.Mesh[] = [];
  const legGeo = new THREE.BoxGeometry(0.14, 0.34, 0.16);
  legGeo.translate(0, -0.17, 0);
  const legCoords: Array<[number, number, number]> = [
    [0.16, 0.34, 0.18],
    [-0.16, 0.34, 0.18],
    [0.16, 0.34, -0.18],
    [-0.16, 0.34, -0.18],
  ];
  for (const [lx, ly, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, furCream);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    bodyGroup.add(leg);
    legs.push(leg);
  }

  // 7. Curved swaying tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.56, -0.3);
  const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.1), furOrange);
  tailBase.position.set(0, 0.18, -0.08);
  tailBase.rotation.x = -0.55;
  tailPivot.add(tailBase);
  bodyGroup.add(tailPivot);

  // 8. Carried recovered crate held overhead when rescuing a fallen box!
  const carriedCrateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.42, 0.68),
    new THREE.MeshStandardMaterial({ color: 0xe3a857, roughness: 0.72 }),
  );
  carriedCrateMesh.position.set(0, 1.82, 0.12);
  carriedCrateMesh.castShadow = true;
  carriedCrateMesh.visible = false;
  bodyGroup.add(carriedCrateMesh);

  return {
    root,
    bodyGroup,
    legs,
    tailPivot,
    carriedCrateMesh,
    update: (state: CatDriverState, elapsed: number) => {
      root.position.set(state.x, state.y, state.z);
      root.rotation.y = state.heading;

      if (state.isSleeping) {
        bodyGroup.position.y = -0.16 + Math.sin(elapsed * 2.2) * 0.025;
        bodyGroup.rotation.x = 0.14;
        bodyGroup.rotation.z = 0.22;
        legs[0].rotation.x = -1.15;
        legs[1].rotation.x = -1.15;
        legs[2].rotation.x = 1.15;
        legs[3].rotation.x = 1.15;
        tailPivot.rotation.z = 0.48 + Math.sin(elapsed * 1.4) * 0.08;
        tailPivot.rotation.x = 0.2;
      } else if (state.activeCareAction === 'eat' || state.activeCareAction === 'drink') {
        bodyGroup.position.y = -0.04;
        bodyGroup.rotation.x = 0.28 + Math.abs(Math.sin(elapsed * 6.5)) * 0.14;
        bodyGroup.rotation.z = 0;
        for (const leg of legs) leg.rotation.x = 0;
        tailPivot.rotation.z = Math.sin(elapsed * 5.2) * 0.32;
        tailPivot.rotation.x = Math.sin(elapsed * 2.8) * 0.12;
      } else {
        const speed = Math.hypot(state.vx, state.vz);
        const bob = state.grounded ? Math.abs(Math.sin(state.walkCycle)) * 0.07 : 0;
        bodyGroup.position.y = bob;
        bodyGroup.rotation.x = 0;
        bodyGroup.rotation.z = 0;

        // Diagonal trot gait
        const stride = Math.min(0.65, speed * 0.12);
        legs[0].rotation.x = Math.sin(state.walkCycle) * stride;
        legs[3].rotation.x = Math.sin(state.walkCycle) * stride;
        legs[1].rotation.x = -Math.sin(state.walkCycle) * stride;
        legs[2].rotation.x = -Math.sin(state.walkCycle) * stride;

        tailPivot.rotation.z = Math.sin(elapsed * 4.2) * 0.25;
        tailPivot.rotation.x = Math.sin(elapsed * 2.5) * 0.1;
      }

      carriedCrateMesh.visible = state.carryingCrateIndex !== null;
    },
  };
}
