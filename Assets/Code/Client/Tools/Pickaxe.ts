import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code";
import { Tool } from "./Tool";
import { Game } from "@Easy/Core/Shared/Game";
import { Remotes } from "Code/Shared/Core/Remotes";
import { Airship } from "@Easy/Core/Shared/Airship";
import SelectionBox from "../Utility/SelectionBox";
import WorldManager from "Code/Shared/Core/WorldManager";
import { Keyboard } from "@Easy/Core/Shared/UserInput";
import { LoadAsset } from "Code/Shared/Common/LoadAsset";

@EnvStart(Env.Client)
export default class Pickaxe extends Tool {
    public ClickedState: boolean = false
    public Speed: number

    public StartClient() {
        warn("char wait")
        
        Game.localPlayer.WaitForCharacter()

        warn("complete")

        const Viewmodel = Airship.Characters.viewmodel
        assert(Viewmodel, "Missing Viewmodel")

        let EventListener = Viewmodel.anim.gameObject.GetComponent<AnimationEventListener>()
        assert(EventListener, `Missing AnimationEventListener`)

        warn("waiting for event")
        EventListener.OnAnimEvent((AnimKey) => {
            print("hello", this.LastCast, this.LastCast.Hit)
            if (AnimKey === "PickaxeHit" && this.LastCast.Hit) {
                print("pikaxe hit event")
                if (this.Speed <= 2.25) {
                    Viewmodel.anim.SetFloat("PickaxeSpeed", 0)
                    
                    task.delay(.15 / this.Speed, () => {
                        Viewmodel.anim.SetFloat("PickaxeSpeed", this.Speed)
                    })
                }

                const Shake = Viewmodel.rig.gameObject.GetComponent<EasyShake>()!
                Shake.Shake(.25)

                const Particles = Instantiate(LoadAsset("Assets/Resources/Prefabs/HitParticles.prefab"))
                Particles.transform.position = this.LastCast.HitPosition
                Particles.transform.rotation = Quaternion.LookRotation(this.LastCast.HitNormal, Vector3.up)
                
                for (const [_, Emitter] of pairs(Particles.GetComponentsInChildren<ParticleSystem>())) {
                    Emitter.Play()
                }

                if (SelectionBox.gameObject.activeSelf) {
                    const VeinSize = Keyboard.IsKeyDown(Key.LeftCtrl) ? 0 : this.Data.Data.Upgrades.Pickaxe.VeinSize
                    const IsPrefab = WorldManager.Get().World.GetPrefabAt(SelectionBox.transform.position) !== undefined

                    print("Fire!")
                    if (VeinSize === 0 || IsPrefab) {
                        Remotes.Pickaxe.Mine.client.FireServer(SelectionBox.transform.position)
                    } else {
                        const Cube = WorldManager.Get().CreateFilledCube(SelectionBox.transform.position.sub(new Vector3(VeinSize, VeinSize, VeinSize)), true, (VeinSize * 2) + 1, undefined, false, false).expect()

                        Remotes.Pickaxe.Mine.client.FireServer(Cube)
                    }
                }
            }
        })
    }

    override OnUpdate(World: VoxelWorld) {
        this.RaycastSelection(World)
    }

    override OnMouseDown() {
        this.Clicked = true

        Airship.Characters.viewmodel?.anim.SetFloat("PickaxeSpeed", this.Speed)
        Airship.Characters.viewmodel?.anim.SetBool("Swing", true)
    }

    override OnMouseUp() {
        if (!this.Clicked) { return }

        this.Clicked = false
        Airship.Characters.viewmodel?.anim.SetBool("Swing", false)
    }

    override OnEquip() {
        SelectionBox.SetActive(true)
    }
}