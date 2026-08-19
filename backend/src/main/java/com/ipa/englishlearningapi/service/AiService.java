package com.ipa.englishlearningapi.service;


import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@Service
public class AiService {

    @Value("${gemini.api.key}")
    private String apiKey;


    @Value("${gemini.api.url}")
    private String apiUrl;



    public String generateWords(
            String topic,
            int quantity
    ){


        String prompt = """

        Create %d English learning words.

        Topic:
        %s


        Return JSON only.

        Format:

        [
          {
            "word":"",
            "ipa":"",
            "meaning":"",
            "examples":[
                "",
                ""
            ]
          }
        ]


        Requirements:

        - Daily English vocabulary.
        - Natural Vietnamese meaning.
        - IPA pronunciation.
        - Two realistic examples.

        """.formatted(quantity, topic);



        return callGemini(prompt);

    }




    private String callGemini(String prompt){


        RestTemplate restTemplate = new RestTemplate();


        String url =
                apiUrl + "?key=" + apiKey;



        Map<String,Object> body = Map.of(

                "contents",
                new Object[]{
                        Map.of(
                                "parts",
                                new Object[]{
                                        Map.of(
                                                "text",
                                                prompt
                                        )
                                }
                        )
                }

        );



        return restTemplate.postForObject(
                url,
                body,
                String.class
        );


    }

}