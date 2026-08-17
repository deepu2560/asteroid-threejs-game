import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import './App.css'

const PLAYFIELD_WIDTH = 24
const PLAYFIELD_HEIGHT = 14

function App() {
  const mountRef = useRef(null)

  useEffect(() => {
    const mountNode = mountRef.current
    if (!mountNode) {
      return undefined
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x00000a)

    const camera = new THREE.OrthographicCamera(
      -PLAYFIELD_WIDTH / 2,
      PLAYFIELD_WIDTH / 2,
      PLAYFIELD_HEIGHT / 2,
      -PLAYFIELD_HEIGHT / 2,
      0.1,
      100,
    )
    camera.position.z = 10

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    mountNode.appendChild(renderer.domElement)

    const resize = () => {
      const { clientWidth, clientHeight } = mountNode
      renderer.setSize(clientWidth, clientHeight)
      const aspect = clientWidth / Math.max(clientHeight, 1)
      const worldAspect = PLAYFIELD_WIDTH / PLAYFIELD_HEIGHT

      if (aspect > worldAspect) {
        const halfWidth = (PLAYFIELD_HEIGHT * aspect) / 2
        camera.left = -halfWidth
        camera.right = halfWidth
        camera.top = PLAYFIELD_HEIGHT / 2
        camera.bottom = -PLAYFIELD_HEIGHT / 2
      } else {
        const halfHeight = PLAYFIELD_WIDTH / aspect / 2
        camera.left = -PLAYFIELD_WIDTH / 2
        camera.right = PLAYFIELD_WIDTH / 2
        camera.top = halfHeight
        camera.bottom = -halfHeight
      }

      camera.updateProjectionMatrix()
    }

    resize()
    window.addEventListener('resize', resize)

    const rocketGeometry = new THREE.BufferGeometry()
    rocketGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.65, -0.55, 0, -0.65, 0.55, 0, 0.7, 0, 0], 3),
    )
    rocketGeometry.setIndex([0, 1, 2])
    rocketGeometry.computeVertexNormals()
    const rocketMaterial = new THREE.MeshBasicMaterial({ color: 0x63d2ff })
    const rocket = new THREE.Mesh(rocketGeometry, rocketMaterial)
    rocket.position.x = -7
    scene.add(rocket)

    const projectileMaterial = new THREE.LineBasicMaterial({ color: 0xfff066 })
    const asteroidGeometry = new THREE.CircleGeometry(0.45, 20)
    const asteroidMaterial = new THREE.MeshBasicMaterial({ color: 0xb7b7b7 })

    const asteroids = []
    const projectiles = []
    const keys = new Set()

    const spawnAsteroid = () => {
      const asteroid = new THREE.Mesh(asteroidGeometry, asteroidMaterial)
      asteroid.position.set(12 + Math.random() * 3, (Math.random() - 0.5) * 10, 0)
      asteroid.userData.speed = 2 + Math.random() * 1.8
      scene.add(asteroid)
      asteroids.push(asteroid)
    }

    const onKeyDown = (event) => {
      keys.add(event.key.toLowerCase())
    }

    const onKeyUp = (event) => {
      keys.delete(event.key.toLowerCase())
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    let spawnTimer = 0
    let fireTimer = 0
    const moveSpeed = 7
    const fireRate = 0.18

    const clock = new THREE.Clock()
    let frameId = 0

    const animate = () => {
      const delta = clock.getDelta()

      if (keys.has('w')) rocket.position.y += moveSpeed * delta
      if (keys.has('s')) rocket.position.y -= moveSpeed * delta
      if (keys.has('a')) rocket.position.x -= moveSpeed * delta
      if (keys.has('d')) rocket.position.x += moveSpeed * delta

      rocket.position.x = THREE.MathUtils.clamp(rocket.position.x, -11, 11)
      rocket.position.y = THREE.MathUtils.clamp(rocket.position.y, -6.5, 6.5)

      spawnTimer -= delta
      if (spawnTimer <= 0) {
        spawnAsteroid()
        spawnTimer = 0.5
      }

      fireTimer -= delta
      if (fireTimer <= 0) {
        const points = [
          new THREE.Vector3(rocket.position.x + 0.8, rocket.position.y, 0),
          new THREE.Vector3(rocket.position.x + 1.2, rocket.position.y, 0),
        ]
        const projectileGeometry = new THREE.BufferGeometry().setFromPoints(points)
        const projectile = new THREE.Line(projectileGeometry, projectileMaterial)
        projectile.userData.speed = 16
        scene.add(projectile)
        projectiles.push(projectile)
        fireTimer = fireRate
      }

      for (let i = projectiles.length - 1; i >= 0; i -= 1) {
        const projectile = projectiles[i]
        projectile.position.x += projectile.userData.speed * delta

        if (projectile.position.x > 14) {
          projectile.geometry.dispose()
          scene.remove(projectile)
          projectiles.splice(i, 1)
        }
      }

      for (let i = asteroids.length - 1; i >= 0; i -= 1) {
        const asteroid = asteroids[i]
        const toRocket = new THREE.Vector2(
          rocket.position.x - asteroid.position.x,
          rocket.position.y - asteroid.position.y,
        )

        if (toRocket.lengthSq() > 0) {
          toRocket.normalize()
          asteroid.position.x += toRocket.x * asteroid.userData.speed * delta
          asteroid.position.y += toRocket.y * asteroid.userData.speed * delta
        }

        let removed = false

        for (let j = projectiles.length - 1; j >= 0; j -= 1) {
          const projectile = projectiles[j]
          const distance = asteroid.position.distanceTo(projectile.position)

          if (distance < 0.7) {
            projectile.geometry.dispose()
            scene.remove(projectile)
            projectiles.splice(j, 1)

            scene.remove(asteroid)
            asteroids.splice(i, 1)
            removed = true
            break
          }
        }

        if (!removed && asteroid.position.distanceTo(rocket.position) < 0.8) {
          scene.remove(asteroid)
          asteroids.splice(i, 1)
        }
      }

      renderer.render(scene, camera)
      frameId = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)

      for (const projectile of projectiles) {
        projectile.geometry.dispose()
      }

      rocketGeometry.dispose()
      rocketMaterial.dispose()
      projectileMaterial.dispose()
      asteroidGeometry.dispose()
      asteroidMaterial.dispose()

      renderer.dispose()
      mountNode.removeChild(renderer.domElement)
    }
  }, [])

  return (
    <main className="game-root">
      <h1>Asteroid Game Boilerplate</h1>
      <p>Move with W / A / S / D</p>
      <div className="game-canvas" ref={mountRef} />
    </main>
  )
}

export default App
