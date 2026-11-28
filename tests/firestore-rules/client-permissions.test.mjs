import test, {before, after} from "node:test";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from "@firebase/rules-unit-testing";
import {
  doc, setDoc, getDoc, serverTimestamp
} from "firebase/firestore";

let env;
let alice;
let bob;

before(async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST);
  env = await initializeTestEnvironment({
    projectId:"demo-fawcett-ledger",
    firestore:{
      host:"127.0.0.1",
      port:Number(process.env.FIRESTORE_EMULATOR_HOST.split(":").pop())
    }
  });
  alice = env.authenticatedContext("client-alice").firestore();
  bob = env.authenticatedContext("client-bob").firestore();
});

after(async () => {
  if (env) await env.cleanup();
});

test("client can create and read own valid consultation", async () => {
  const ref = doc(alice,"consultRequests","valid-consult");
  await assertSucceeds(setDoc(ref,{
    clientUid:"client-alice",
    clientName:"Synthetic Client",
    clientEmail:"synthetic@example.invalid",
    phone:"0000000000",
    instagram:"",
    preferredContactMethod:"email",
    preferredArtist:"autumn",
    assignedInbox:"general",
    assignedArtistId:null,
    status:"new",
    request:{},
    coverUp:{},
    timeline:{},
    readiness:{},
    acknowledgements:{},
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  }));
  await assertSucceeds(getDoc(ref));
  await assertFails(getDoc(doc(bob,"consultRequests","valid-consult")));
});

test("client cannot forge consultation status or extra fields",async()=>{
  const ref=doc(alice,"consultRequests","forged-consult");
  await assertFails(setDoc(ref,{
    clientUid:"client-alice",
    status:"approved",
    unexpectedField:true
  }));
});

test("message must reference sender-owned conversation",async()=>{
  await assertSucceeds(setDoc(
    doc(alice,"conversations","alice-conversation"),
    {clientUid:"client-alice"}
  ));

  const message={
    clientUid:"client-alice",
    senderUid:"client-alice",
    senderRole:"client",
    conversationId:"alice-conversation",
    body:"Synthetic test",
    createdAt:serverTimestamp()
  };

  await assertSucceeds(setDoc(
    doc(alice,"messages","valid-message"),message
  ));

  await assertFails(setDoc(
    doc(bob,"messages","forged-message"),
    {...message,clientUid:"client-bob",senderUid:"client-bob"}
  ));

  await assertFails(setDoc(
    doc(alice,"messages","missing-conversation"),
    {...message,conversationId:"does-not-exist"}
  ));
});
