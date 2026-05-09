import Character from "@Easy/Core/Shared/Character/Character"
import { Game } from "@Easy/Core/Shared/Game"
import { Bin } from "@Easy/Core/Shared/Util/Bin"

export default class UIHealthBarComponent extends AirshipBehaviour {
    public HealthBar: Image
    public CharacterConnections = new Bin()
    public BarConnections = new Bin()

    public BindHealthbar(Character: Character) {
        this.BarConnections.Clean()
        this.BarConnections.Add(Character.onHealthChanged.Connect(() => {
            this.UpdateBar(Character.GetHealth(), Character.GetMaxHealth())
        }))

        this.UpdateBar(Character.GetHealth(), Character.GetMaxHealth())
    }

    public UpdateBar(Health: number, MaxHealth: number) {
        this.HealthBar.rectTransform.sizeDelta = new Vector2(295 * (Health/MaxHealth), 10)
    }

    override OnEnable() {
        this.CharacterConnections.Add(Game.localPlayer.ObserveCharacter((Character) => {
            if (Character) {
                this.BindHealthbar(Character)
            }
        }))

        if (Game.localPlayer.character) {
            this.BindHealthbar(Game.localPlayer.character!)
        }
    }

    override OnDisable() {
        this.CharacterConnections.Clean()
        this.BarConnections.Clean()
    }
}