import { Game } from "@Easy/Core/Shared/Game";
import { Keyboard } from "@Easy/Core/Shared/UserInput";

export default class LadderComponent extends AirshipBehaviour {
    public Enabled: boolean = true

    @Client()
    override FixedUpdate() {
        if (!this.Enabled) { return }
        
        const Character = Game.localPlayer.character

        if (Character) {
            const Inside = Character.transform.position.sub(this.transform.position).magnitude <= 1.25

            if (Inside && Keyboard.IsKeyDown(Key.Space)) {
                const Rigid = Character.gameObject.GetComponent<Rigidbody>()

                if (Rigid) {
                    Rigid.linearVelocity = new Vector3(Rigid.linearVelocity.x, 6.5, Rigid.linearVelocity.z)
                }
            }
        }
    }
}