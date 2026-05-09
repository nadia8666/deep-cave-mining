import { Asset } from "@Easy/Core/Shared/Asset"
import Character from "@Easy/Core/Shared/Character/Character"
import { Player } from "@Easy/Core/Shared/Player/Player"
import { LoadAsset } from "Code/Shared/Common/LoadAsset"

export default class CharacterAssetComponent extends AirshipBehaviour {
    @Server()
    public AddItems(Player: Player, Character: Character) {
        const Sounds = Instantiate(LoadAsset("Assets/Resources/Prefabs/CharacterSoundSource.prefab"))
        Sounds.transform.SetParent(Character.transform)
        Sounds.name = "CharacterSoundSource"
        NetworkServer.Spawn(Sounds) // TODO: set parent

        const Flash = Instantiate(LoadAsset("Assets/Resources/Prefabs/PlayerLight.prefab"))
        Flash.name = "PlayerLight"
        Flash.transform.SetParent(Character.transform)
        NetworkServer.Spawn(Flash, Player.networkIdentity.connectionToClient as unknown as NetworkConnection)
    }
}