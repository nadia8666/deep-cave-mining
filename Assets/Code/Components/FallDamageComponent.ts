import Character from "@Easy/Core/Shared/Character/Character";
import { Bin } from "@Easy/Core/Shared/Util/Bin";
import { Remotes } from "Code/Shared/Core/Remotes";
import Framework from "Code/Client/CoreClient";

export default class FallDamageComponent extends AirshipBehaviour {
    public Character: Character
    public RigidBody: Rigidbody
    public WatchConnection: EngineEventConnection|undefined
    public WatchingVelocity: boolean = false
    public HealAccumulated: number = 0

    override OnEnable() {
        if (!this.Character) { return }

        this.WatchingVelocity = true

        this.WatchConnection = this.Character.movement.OnImpactWithGround((Velocity: Vector3) => {
            if (Velocity.y <= -30) {
                Remotes.Player.FallDamage.client.FireServer(-Velocity.y / 3)

                Framework.Get().DamageEffect()
            }
        })
    }

    @Client()
    override FixedUpdate(DeltaTime: number) {
        this.HealAccumulated += DeltaTime

        while (this.HealAccumulated >= 1) {
            this.HealAccumulated--

            Remotes.Player.Heal.client.FireServer()
        }
    }

    @Client()
    override OnDisable() {
        if (this.WatchConnection) {
            Bridge.DisconnectEvent(this.WatchConnection)
        }

        this.WatchingVelocity = false
    }
}